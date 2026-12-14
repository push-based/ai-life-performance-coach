import { OfflineViolationError } from '../shared/ollama-client.js';
import { OllamaToolModel } from './ollama-tool-model.js';

describe('OllamaToolModel', () => {
  it('refuses non-localhost hosts just like Tier 1', () => {
    expect(
      () =>
        new OllamaToolModel({
          model: 'qwen2.5:7b',
          host: 'https://ollama.example.com',
        }),
    ).toThrow(OfflineViolationError);

    expect(
      () =>
        new OllamaToolModel({
          model: 'qwen2.5:7b',
          host: 'http://192.168.1.42:11434',
        }),
    ).toThrow(OfflineViolationError);
  });

  it('calls localhost /api/chat with tools and parses object and JSON-string tool arguments', async () => {
    const seenUrls: string[] = [];
    const seenBodies: Record<string, unknown>[] = [];
    const fakeFetch: typeof fetch = async (input, init) => {
      seenUrls.push(String(input));
      seenBodies.push(JSON.parse(String(init?.body)));
      return new Response(
        JSON.stringify({
          message: {
            role: 'assistant',
            content: 'Checking your plan.',
            tool_calls: [
              {
                id: 'tc-1',
                function: {
                  name: 'planning_overview',
                  arguments: { today: '2026-12-13' },
                },
              },
              {
                function: {
                  name: 'read_note',
                  arguments: '{"path":"Plans/2026-12-13.md"}',
                },
              },
            ],
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    };

    const model = new OllamaToolModel({
      model: 'qwen2.5:7b',
      host: 'http://127.0.0.1:11434',
      fetch: fakeFetch,
    });

    const reply = await model.chat(
      [
        { role: 'system', content: 'Be helpful.' },
        { role: 'user', content: "What's on today?" },
      ],
      [
        {
          name: 'planning_overview',
          description: 'Show overview',
          inputSchema: { type: 'object', properties: {} },
          readOnly: true,
        },
      ],
    );

    expect(seenUrls).toEqual(['http://127.0.0.1:11434/api/chat']);
    expect(seenBodies[0]['model']).toBe('qwen2.5:7b');
    expect(seenBodies[0]['stream']).toBe(false);
    expect(seenBodies[0]['tools']).toEqual([
      {
        type: 'function',
        function: {
          name: 'planning_overview',
          description: 'Show overview',
          parameters: { type: 'object', properties: {} },
        },
      },
    ]);
    expect(reply).toEqual({
      content: 'Checking your plan.',
      toolCalls: [
        {
          id: 'tc-1',
          name: 'planning_overview',
          arguments: { today: '2026-12-13' },
        },
        {
          name: 'read_note',
          arguments: { path: 'Plans/2026-12-13.md' },
        },
      ],
    });
  });
});
