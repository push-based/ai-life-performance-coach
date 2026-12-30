import { serverArgs } from './vault-client.js';

describe('serverArgs', () => {
  it('starts the vault server as a local agent, so a private vault opens', () => {
    expect(serverArgs({ serverBin: '/srv/main.js' })).toEqual([
      '/srv/main.js',
      'serve',
      '--local-agent',
    ]);
  });

  it('passes the vault when one is given', () => {
    expect(serverArgs({ serverBin: '/srv/main.js', vault: '/v' })).toEqual([
      '/srv/main.js',
      'serve',
      '--local-agent',
      '--vault',
      '/v',
    ]);
  });

  it('passes the tool profile when one is given', () => {
    expect(
      serverArgs({
        serverBin: '/srv/main.js',
        profile: 'planning',
        vault: '/v',
      }),
    ).toEqual([
      '/srv/main.js',
      'serve',
      '--local-agent',
      '--profile',
      'planning',
      '--vault',
      '/v',
    ]);
  });
});
