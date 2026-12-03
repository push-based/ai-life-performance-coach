import { UnusableReplyError } from '@ai-coach/application';
import type { z } from 'zod';
import {
  VaultContractError,
  type VaultClient,
} from '../client/vault-client.js';
import { McpSessionLog } from './mcp-session-log.js';

function fakeClient(reply: unknown) {
  const calls: { tool: string; args: object }[] = [];
  const client = {
    async call<T>(tool: string, args: object, schema: z.ZodType<T>) {
      calls.push({ tool, args });
      const parsed = schema.safeParse(reply);
      if (!parsed.success)
        throw new VaultContractError(tool, parsed.error.message);
      return parsed.data;
    },
  } as unknown as VaultClient;
  return { client, calls };
}

const item = {
  challenge: 'Why does spacing help?',
  answer: 'Forgetting a little makes recall work harder.',
};

describe('McpSessionLog.tier2Payload', () => {
  it('asks for no assertions and passes only questions and answers', async () => {
    const { client, calls } = fakeClient({ items: [item] });

    const payload = await new McpSessionLog(client).tier2Payload('s-1');

    expect(calls).toEqual([
      { tool: 'tier2_payload', args: { session_id: 's-1' } },
    ]);
    expect(payload.items).toEqual([item]);
  });

  it('drops core assertions the server sent when they were not asked for', async () => {
    const { client } = fakeClient({
      items: [{ ...item, core_assertions: ['Spacing slows forgetting.'] }],
    });

    const payload = await new McpSessionLog(client).tier2Payload('s-1');

    expect(payload.items).toEqual([item]);
  });

  it('passes core assertions only when they are asked for', async () => {
    const { client, calls } = fakeClient({
      items: [{ ...item, core_assertions: ['Spacing slows forgetting.'] }],
    });

    const payload = await new McpSessionLog(client).tier2Payload('s-1', {
      includeAssertions: true,
    });

    expect(calls[0].args).toEqual({
      session_id: 's-1',
      include_assertions: true,
    });
    expect(payload.items).toEqual([
      { ...item, coreAssertions: ['Spacing slows forgetting.'] },
    ]);
  });

  it('refuses a reply that carries anything beyond the allowed fields', async () => {
    const { client } = fakeClient({
      items: [{ ...item, body: 'The whole note body.' }],
    });

    await expect(
      new McpSessionLog(client).tier2Payload('s-1'),
    ).rejects.toBeInstanceOf(UnusableReplyError);
  });
});
