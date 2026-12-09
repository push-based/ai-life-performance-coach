import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';
import { UnavailableError, UnusableReplyError } from '@ai-coach/application';
import {
  candidatesFromLabels,
  DecisionError,
  DecisionPrivacyError,
} from '@ai-coach/domain';
import { BasalDecisionModel } from './basal-decision-model.js';
import { normalizeBasalLang } from './basal-payload.js';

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

describe('normalizeBasalLang', () => {
  it('maps Polish and English names and locale tags to Basal ISO codes', () => {
    expect(normalizeBasalLang('Polish')).toBe('pl');
    expect(normalizeBasalLang('pl-PL')).toBe('pl');
    expect(normalizeBasalLang('English')).toBe('en');
    expect(normalizeBasalLang('en_US')).toBe('en');
    expect(normalizeBasalLang('de')).toBe('de');
    expect(normalizeBasalLang(undefined)).toBeUndefined();
    expect(normalizeBasalLang('   ')).toBeUndefined();
    expect(normalizeBasalLang('Klingon')).toBeUndefined();
  });
});

describe('BasalDecisionModel', () => {
  it('posts type=choice to /v1/basal and maps calibrated probabilities into ranked items', async () => {
    await withStubServer(
      (_call, res) => {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(
          JSON.stringify({
            model: 'basal-3.0-mini-GGUF',
            answers: {
              decision: {
                type: 'choice',
                choice: 'c1',
                probabilities: {
                  c1: 0.7012400031089783,
                  c2: 0.1485820859670639,
                  c3: 0.1501779705286026,
                },
                confidence: 0.7012400031089783,
              },
            },
            usage: {
              input_tokens: 241,
              output_tokens: 0,
              questions: 1,
              branches: 1,
              latency_ms: 5379.47,
            },
          }),
        );
      },
      async (url, calls) => {
        const adapter = new BasalDecisionModel({ host: url });
        const reply = await adapter.rank({
          candidates: [
            { id: 'c1', label: 'Esencjalista', details: 'Focus on essentials' },
            { id: 'c2', label: 'Ego to Twój wróg' },
            {
              id: 'c3',
              label: 'Negocjuj jakby od tego zależało twoje życie',
            },
          ],
          criteria: 'Which book should I read next?',
          language: 'Polish',
          vaultContext: 'Active projects:\n- Konferencja 2026',
        });

        expect(reply.model).toBe('basal-3.0-mini-GGUF');
        expect(reply.ranked).toEqual([
          { id: 'c1', score: 0.7012400031089783 },
          { id: 'c3', score: 0.1501779705286026 },
          { id: 'c2', score: 0.1485820859670639 },
        ]);

        expect(calls).toHaveLength(1);
        expect(calls[0]?.url).toBe('/v1/basal');
        expect(calls[0]?.body).toEqual({
          state:
            'Decision criteria: Which book should I read next?\n\nActive projects:\n- Konferencja 2026',
          lang: 'pl',
          questions: {
            decision: {
              type: 'choice',
              instructions: 'Which book should I read next?',
              criteria: {
                c1: 'Esencjalista — Focus on essentials',
                c2: 'Ego to Twój wróg',
                c3: 'Negocjuj jakby od tego zależało twoje życie',
              },
            },
          },
        });
      },
    );
  });

  it('switches to type=rank when candidate count exceeds maxChoiceOptions', async () => {
    await withStubServer(
      (_call, res) => {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(
          JSON.stringify({
            model: 'basal-3.0-mini-GGUF',
            answers: {
              decision: {
                type: 'rank',
                ranking: [
                  { key: 'c3', score: 0.94, yes: 0.96 },
                  { key: 'c1', score: 0.62, yes: 0.62 },
                  { key: 'c2', score: 0.28, yes: 0.28 },
                ],
                top: 'c3',
                candidates: 3,
              },
            },
          }),
        );
      },
      async (url, calls) => {
        const adapter = new BasalDecisionModel({
          host: url,
          maxChoiceOptions: 2,
        });
        const reply = await adapter.rank({
          candidates: candidatesFromLabels(['Alpha', 'Beta', 'Gamma']),
          criteria: 'Highest leverage this week',
          language: 'English',
        });

        expect(reply.model).toBe('basal-3.0-mini-GGUF');
        expect(reply.ranked).toEqual([
          { id: 'c3', score: 0.94 },
          { id: 'c1', score: 0.62 },
          { id: 'c2', score: 0.28 },
        ]);
        expect(calls).toHaveLength(1);
        expect(calls[0]?.body).toEqual({
          state: 'Highest leverage this week',
          lang: 'en',
          questions: {
            decision: {
              type: 'rank',
              instructions:
                'Does {candidate} best satisfy: Highest leverage this week?',
              candidates: [
                { key: 'c1', text: 'Alpha' },
                { key: 'c2', text: 'Beta' },
                { key: 'c3', text: 'Gamma' },
              ],
              top: 2,
            },
          },
        });
      },
    );
  });

  it('preserves explicit /v1/basal and /v1/systemone paths and falls back to configured model name', async () => {
    const urls: string[] = [];
    const stubFetch: typeof fetch = async (input) => {
      urls.push(String(input));
      return new Response(
        JSON.stringify({
          answers: {
            decision: {
              type: 'choice',
              probabilities: { c1: 0.6, c2: 0.4 },
            },
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    };

    const basalEndpoint = new BasalDecisionModel({
      host: 'http://127.0.0.1:8080/v1/basal',
      model: 'custom-basal',
      fetch: stubFetch,
    });
    const reply = await basalEndpoint.rank({
      candidates: candidatesFromLabels(['A', 'B']),
    });
    expect(reply.model).toBe('custom-basal');

    const systemOneEndpoint = new BasalDecisionModel({
      host: 'http://127.0.0.1:8080/v1/systemone',
      fetch: stubFetch,
    });
    await systemOneEndpoint.rank({
      candidates: candidatesFromLabels(['A', 'B']),
    });

    expect(urls).toEqual([
      'http://127.0.0.1:8080/v1/basal',
      'http://127.0.0.1:8080/v1/systemone',
    ]);
  });

  it('throws UnusableReplyError on non-JSON or schema-invalid Basal responses', async () => {
    await withStubServer(
      (_call, res) => {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ model: 'basal-3.0', answers: {} }));
      },
      async (url) => {
        const adapter = new BasalDecisionModel({ host: url });
        await expect(
          adapter.rank({ candidates: candidatesFromLabels(['A', 'B']) }),
        ).rejects.toThrow(UnusableReplyError);
      },
    );

    await withStubServer(
      (_call, res) => {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(
          JSON.stringify({
            answers: { decision: { type: 'choice', probabilities: {} } },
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

    await withStubServer(
      (_call, res) => {
        res.writeHead(200, { 'content-type': 'text/plain' });
        res.end('not json');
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

  it('rejects invalid maxChoiceOptions below 2', () => {
    expect(() => new BasalDecisionModel({ maxChoiceOptions: 1 })).toThrow(
      DecisionError,
    );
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
          answers: {
            decision: {
              type: 'choice',
              choice: 'c1',
              probabilities: { c1: 0.78, c2: 0.22 },
              confidence: 0.78,
            },
          },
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
    expect(reply.ranked).toEqual([
      { id: 'c1', score: 0.78 },
      { id: 'c2', score: 0.22 },
    ]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe('https://api.basal.example/v1/basal');
    expect(calls[0]?.headers['authorization']).toBe('Bearer secret-token');
  });
});
