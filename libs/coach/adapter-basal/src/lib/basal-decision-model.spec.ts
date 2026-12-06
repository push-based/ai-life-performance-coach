import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';
import { UnavailableError, UnusableReplyError } from '@ai-coach/application';
import { candidatesFromLabels, DecisionPrivacyError } from '@ai-coach/domain';
import { BasalDecisionModel } from './basal-decision-model.js';

interface RecordedHttpCall {
  url: string;
  headers: IncomingMessage['headers'];
  body: Record<string, unknown>;
}

async function withStubServer(
  handler: (call: RecordedHttpCall, res: ServerResponse) => void,
  run: (url: string, calls: RecordedHttpCall[]) => Promise<void>,
): Promise<void> {
  const calls: RecordedHttpCall[] = [];
  const server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8');
      const call: RecordedHttpCall = {
        url: req.url ?? '',
        headers: req.headers,
        body: text ? (JSON.parse(text) as Record<string, unknown>) : {},
      };
      calls.push(call);
      handler(call, res);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${port}`, calls);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

describe('BasalDecisionModel', () => {
  it('ranks candidates against a local loopback OpenAI-compatible server with vault context', async () => {
    await withStubServer(
      (_call, res) => {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(
          JSON.stringify({
            model: 'basal-3.0',
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    ranked: [
                      {
                        id: 'c2',
                        score: 0.94,
                        rationale: 'Priorytet zgodny z aktywnym projektem.',
                      },
                      {
                        id: 'c1',
                        score: 0.61,
                        rationale: 'Wartościowe, ale mniej pilne.',
                      },
                    ],
                  }),
                },
              },
            ],
          }),
        );
      },
      async (url, calls) => {
        const adapter = new BasalDecisionModel({
          host: url,
          model: 'basal-3.0',
          nonce: () => 'deadbeef',
        });
        const reply = await adapter.rank({
          candidates: candidatesFromLabels([
            'Przeczytać książkę o historii',
            'Dokończyć prezentację na konferencję',
          ]),
          criteria: 'Największy wpływ w tym tygodniu',
          vaultContext: 'Active projects:\n- Konferencja 2026',
        });

        expect(reply.model).toBe('basal-3.0');
        expect(reply.ranked).toHaveLength(2);
        expect(reply.ranked[0]?.id).toBe('c2');
        expect(calls).toHaveLength(1);
        expect(calls[0]?.url).toBe('/v1/chat/completions');
        expect(calls[0]?.body['model']).toBe('basal-3.0');
        const messages = calls[0]?.body['messages'] as { content: string }[];
        expect(messages[1]?.content).toContain('<context-deadbeef>');
        expect(messages[1]?.content).toContain('Konferencja 2026');
      },
    );
  });

  it('retries once when the model returns malformed JSON and accepts fenced JSON', async () => {
    let attempt = 0;
    await withStubServer(
      (_call, res) => {
        attempt++;
        res.writeHead(200, { 'content-type': 'application/json' });
        const content =
          attempt === 1
            ? 'not valid json at all'
            : '```json\n{"ranked":[{"id":"c1","score":0.9,"rationale":"First"},{"id":"c2","score":0.5,"rationale":"Second"}]}\n```';
        res.end(
          JSON.stringify({
            model: 'basal-3.0',
            choices: [{ message: { content } }],
          }),
        );
      },
      async (url, calls) => {
        const adapter = new BasalDecisionModel({ host: url });
        const reply = await adapter.rank({
          candidates: candidatesFromLabels(['A', 'B']),
        });
        expect(calls).toHaveLength(2);
        expect(reply.ranked[0]?.id).toBe('c1');
      },
    );
  });

  it('throws UnusableReplyError when the model keeps returning unusable content', async () => {
    await withStubServer(
      (_call, res) => {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(
          JSON.stringify({
            model: 'basal-3.0',
            choices: [{ message: { content: 'still not json' } }],
          }),
        );
      },
      async (url) => {
        const adapter = new BasalDecisionModel({ host: url });
        await expect(
          adapter.rank({ candidates: candidatesFromLabels(['A', 'B']) }),
        ).rejects.toThrow(UnusableReplyError);
      },
    );
  });

  it('throws UnavailableError on HTTP error status or unreachable endpoint', async () => {
    await withStubServer(
      (_call, res) => {
        res.writeHead(503, { 'content-type': 'text/plain' });
        res.end('Model loading');
      },
      async (url) => {
        const adapter = new BasalDecisionModel({ host: url });
        await expect(
          adapter.rank({ candidates: candidatesFromLabels(['A', 'B']) }),
        ).rejects.toThrow(UnavailableError);
      },
    );

    const unreachable = new BasalDecisionModel({
      host: 'http://127.0.0.1:1',
      timeoutMs: 1_000,
    });
    await expect(
      unreachable.rank({ candidates: candidatesFromLabels(['A', 'B']) }),
    ).rejects.toThrow(UnavailableError);
  });

  it('sends Bearer authorization on remote endpoints and refuses vault context as defense-in-depth', async () => {
    const calls: { url: string; headers: Record<string, string> }[] = [];
    const stubFetch: typeof fetch = async (input, init) => {
      calls.push({
        url: String(input),
        headers: (init?.headers as Record<string, string>) ?? {},
      });
      return new Response(
        JSON.stringify({
          model: 'basal-3.0',
          choices: [
            {
              message: {
                content: JSON.stringify({
                  ranked: [
                    { id: 'c1', score: 0.8, rationale: 'Better fit' },
                    { id: 'c2', score: 0.4, rationale: 'Weaker fit' },
                  ],
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    };

    const remote = new BasalDecisionModel({
      host: 'https://api.basal.example/v1',
      apiKey: 'secret-token',
      fetch: stubFetch,
    });

    await expect(
      remote.rank({
        candidates: candidatesFromLabels(['A', 'B']),
        vaultContext: 'Private vault note',
      }),
    ).rejects.toThrow(DecisionPrivacyError);
    expect(calls).toHaveLength(0);

    const reply = await remote.rank({
      candidates: candidatesFromLabels(['A', 'B']),
      criteria: 'Impact',
    });
    expect(reply.ranked).toHaveLength(2);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe('https://api.basal.example/v1/chat/completions');
    expect(calls[0]?.headers['authorization']).toBe('Bearer secret-token');
  });
});
