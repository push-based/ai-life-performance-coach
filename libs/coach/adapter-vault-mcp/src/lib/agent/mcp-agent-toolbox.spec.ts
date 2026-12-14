import { UnavailableError } from '@ai-coach/application';
import { VaultClient } from '../client/vault-client.js';
import { McpAgentToolbox } from './mcp-agent-toolbox.js';

describe('McpAgentToolbox', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('connects with any requested profile and maps tools, calls, and close', async () => {
    const fakeClient = {
      listTools: vi.fn().mockResolvedValue([
        {
          name: 'list_notes',
          description: 'List notes',
          inputSchema: { type: 'object', properties: {} },
          annotations: { readOnlyHint: true },
        },
        {
          name: 'create_workstream',
          description: 'Create workstream',
          inputSchema: { type: 'object', properties: {} },
        },
      ]),
      callRaw: vi.fn().mockResolvedValue({ isError: false, text: '{}' }),
      close: vi.fn().mockResolvedValue(undefined),
    };
    const connectSpy = vi
      .spyOn(VaultClient, 'connect')
      .mockResolvedValue(fakeClient as unknown as VaultClient);

    const toolbox = await McpAgentToolbox.connect({
      serverBin: 'life-vault-mcp',
      vault: '/tmp/vault',
      profile: 'organizing',
    });

    expect(connectSpy).toHaveBeenCalledWith({
      serverBin: 'life-vault-mcp',
      vault: '/tmp/vault',
      profile: 'organizing',
    });

    const tools = await toolbox.listTools();
    expect(tools).toEqual([
      {
        name: 'list_notes',
        description: 'List notes',
        inputSchema: { type: 'object', properties: {} },
        readOnly: true,
      },
      {
        name: 'create_workstream',
        description: 'Create workstream',
        inputSchema: { type: 'object', properties: {} },
        readOnly: false,
      },
    ]);

    await expect(
      toolbox.callTool('list_notes', { folder: '1.Projects' }),
    ).resolves.toEqual({ isError: false, text: '{}' });
    expect(fakeClient.callRaw).toHaveBeenCalledWith('list_notes', {
      folder: '1.Projects',
    });

    await toolbox.close();
    expect(fakeClient.close).toHaveBeenCalledTimes(1);
  });

  it('wraps connection errors in UnavailableError', async () => {
    vi.spyOn(VaultClient, 'connect').mockRejectedValue(
      new Error('spawn ENOENT'),
    );

    await expect(
      McpAgentToolbox.connect({
        serverBin: 'missing-bin',
        profile: 'organizing',
      }),
    ).rejects.toBeInstanceOf(UnavailableError);
  });
});
