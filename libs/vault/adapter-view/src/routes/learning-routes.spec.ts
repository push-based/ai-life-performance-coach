import type { LearningView, Vault } from '@askesis/vault-application';
import { createVaultViewServer, listenOnLoopback } from '../view.js';

describe('learning HTTP route', () => {
  it('serves /learning.json with vaultName and learning view payload', async () => {
    const view: LearningView = {
      generatedAt: '2026-10-01T12:00:00.000Z',
      profile: {
        path: '2.Areas/Learning/Profile.md',
        area: 'Learning',
        weeklyCapacityHours: 6,
        focusHorizon: '2026-Q4',
        priorities: ['Systems'],
        preferences: ['Hands-on'],
        preferredPlatforms: ['Frontend Masters'],
        updated: '2026-10-01',
        body: 'Focus on distributed systems.',
      },
      skills: [],
      courses: [],
    };
    const vault = {
      root: '/tmp/my-life-vault',
      learningView: async () => view,
    } as unknown as Vault;

    const server = createVaultViewServer(vault, { token: 'test-token' });
    const baseUrl = await listenOnLoopback(server, 0);
    try {
      const res = await fetch(`${baseUrl}learning.json`);
      expect(res.status).toBe(200);
      const body = (await res.json()) as LearningView & { vaultName: string };
      expect(body.vaultName).toBe('my-life-vault');
      expect(body.profile?.weeklyCapacityHours).toBe(6);
      expect(body.skills).toEqual([]);
      expect(body.courses).toEqual([]);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
