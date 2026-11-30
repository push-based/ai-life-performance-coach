import type { Planning } from '@ai-coach/vault-domain';
import { planningOverview } from './planning-overview.js';

const basePlanning: Planning = {
  projects: [
    {
      name: 'Expo2026',
      folder: '1.Projects/Expo2026',
      note: '1.Projects/Expo2026/Expo2026.md',
      status: 'in-progress',
      deadline: '2026-12-01',
      doneWhen: 'Done',
      archived: false,
      packets: [],
      workstreams: [
        {
          name: 'Talks',
          project: 'Expo2026',
          path: '1.Projects/Expo2026/Workstreams/Talks.md',
          note: '1.Projects/Expo2026/Workstreams/Talks.md',
          status: 'in-progress',
          notes: ['1.Projects/Expo2026/Workstreams/Talks.md'],
        },
      ],
    },
    {
      name: 'Old2025',
      folder: '4.Archive/Old2025',
      note: '4.Archive/Old2025/Old2025.md',
      status: 'done',
      deadline: null,
      doneWhen: null,
      archived: true,
      packets: [],
      workstreams: [],
    },
  ],
  areas: [
    {
      name: 'Health',
      path: '2.Areas/Health.md',
      note: '2.Areas/Health.md',
      status: 'in-progress',
      notes: ['2.Areas/Health.md'],
    },
  ],
  plans: [
    {
      level: 'month',
      period: '2026-11',
      path: 'Plans/Monthly/2026-11.md',
      title: '2026-11',
    },
    {
      level: 'week',
      period: '2026-W45',
      path: 'Plans/Weekly/2026-W45.md',
      title: '2026-W45',
    },
  ],
  habits: [
    {
      text: 'Up at 6:00',
      rule: 'every day',
      note: '2.Areas/Health.md',
      line: 2,
      owner: { project: null, workstream: null, area: 'Health' },
    },
  ],
  tasks: [
    {
      note: '1.Projects/Expo2026/Workstreams/Talks.md',
      line: 0,
      text: 'Announce keynote',
      state: 'open',
      owner: { project: 'Expo2026', workstream: 'Talks', area: null },
      plan: null,
      size: 'M',
      weight: 3,
      scheduled: '2026-11-03',
      doneOn: null,
      cancelledOn: null,
      missedReason: null,
      priority: 'high',
      slipped: [],
      recurrence: null,
      id: 'keynote',
      blockedBy: [],
      blockId: null,
      goal: false,
      habit: false,
      parent: null,
      links: [],
    },
    {
      note: '1.Projects/Expo2026/Workstreams/Talks.md',
      line: 1,
      text: 'Overdue task',
      state: 'open',
      owner: { project: 'Expo2026', workstream: 'Talks', area: null },
      plan: null,
      size: null,
      weight: 1,
      scheduled: '2026-10-20',
      doneOn: null,
      cancelledOn: null,
      missedReason: null,
      priority: null,
      slipped: [],
      recurrence: null,
      id: null,
      blockedBy: [],
      blockId: null,
      goal: false,
      habit: false,
      parent: null,
      links: [],
    },
    {
      note: 'Plans/Monthly/2026-11.md',
      line: 2,
      text: 'Ship talks',
      state: 'open',
      owner: { project: 'Expo2026', workstream: null, area: null },
      plan: { level: 'month', period: '2026-11' },
      size: null,
      weight: 1,
      scheduled: null,
      doneOn: null,
      cancelledOn: null,
      missedReason: null,
      priority: null,
      slipped: [],
      recurrence: null,
      id: null,
      blockedBy: [],
      blockId: 'ship-talks',
      goal: true,
      habit: false,
      parent: null,
      links: [],
    },
  ],
  warnings: [],
};

describe('planningOverview', () => {
  it('validates invalid period and scope combinations', () => {
    expect(planningOverview(basePlanning, { period: 'bad' })).toEqual({
      error:
        '"bad" is not a period: use YYYY, YYYY-Qn, YYYY-MM, YYYY-Www or YYYY-MM-DD',
    });
    expect(planningOverview(basePlanning, { scope: 'period' })).toEqual({
      error: "scope 'period' needs a period",
    });
    expect(planningOverview(basePlanning, { scope: 'tasks' })).toEqual({
      error: "scope 'tasks' needs 'project', 'area', or 'workstream'",
    });
  });

  it('returns period slice with scheduled, overdue, and parent goals', () => {
    const res = planningOverview(basePlanning, {
      period: '2026-W45',
      scope: 'period',
    });
    expect('error' in res).toBe(false);
    if ('error' in res) return;
    expect(res.scheduled?.map((t) => t.text)).toEqual(['Announce keynote']);
    expect(res.overdue?.map((t) => t.text)).toEqual(['Overdue task']);
    expect(res.parentGoals?.map((t) => t.text)).toEqual(['Ship talks']);
  });

  it('returns compact openTasks for scope tasks and excludes archived projects', () => {
    const res = planningOverview(basePlanning, {
      project: 'Expo2026',
      scope: 'tasks',
    });
    expect('error' in res || !('projects' in res)).toBe(false);
    if ('error' in res || !('projects' in res)) return;
    expect(res.projects.map((p) => p.name)).toEqual(['Expo2026']);
    expect(res.openTasks[1]).toEqual({
      note: '1.Projects/Expo2026/Workstreams/Talks.md',
      line: 1,
      text: 'Overdue task',
      state: 'open',
      owner: { project: 'Expo2026', workstream: 'Talks', area: null },
      scheduled: '2026-10-20',
    });
  });
});
