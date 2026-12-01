import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { PlansApi } from './plans.api.js';
import type { GoalNodeDto, PlanRowDto, PlansViewDto } from './plans.dto.js';
import { PlansStore } from './plans.store.js';
import { ShellStore } from '../shell/shell.store.js';
import { initAngularTestEnv, provideTestBase } from '../testing/test-env.js';
import { UrlHashService } from '../shell/url-hash.service.js';

function makeGoal(overrides: Partial<GoalNodeDto>): GoalNodeDto {
  return {
    text: 'Ship v1',
    note: 'Plans/2026-Q4.md',
    level: 'quarter',
    period: '2026-Q4',
    start: '2026-10-01',
    end: '2026-12-31',
    blockId: null,
    status: 'open',
    slipped: [],
    owner: { project: 'Alpha', workstream: null, area: null },
    row: 'project:Alpha',
    children: [],
    ...overrides,
  };
}

function makeRow(overrides: Partial<PlanRowDto>): PlanRowDto {
  return {
    id: 'project:Alpha',
    kind: 'project',
    name: 'Alpha',
    project: 'Alpha',
    archived: false,
    status: 'active',
    note: 'Projects/Alpha.md',
    deadline: '2026-12-31',
    doneWhen: 'Done',
    packets: [],
    cells: [{ done: 3, planned: 5 }],
    tasks: [],
    ...overrides,
  };
}

function makePlansView(overrides?: Partial<PlansViewDto>): PlansViewDto {
  const child = makeGoal({
    text: 'Finish API',
    level: 'month',
    period: '2026-12',
    start: '2026-12-01',
    end: '2026-12-31',
    status: 'met',
    row: 'workstream:API',
  });
  return {
    today: '2026-12-01',
    span: {
      level: 'quarter',
      period: '2026-Q4',
      start: '2026-10-01',
      end: '2026-12-31',
    },
    by: 'month',
    previous: '2026-Q3',
    next: '2027-Q1',
    columns: [
      {
        level: 'month',
        period: '2026-12',
        start: '2026-12-01',
        end: '2026-12-31',
        current: true,
      },
    ],
    rows: [
      makeRow({ id: 'project:Alpha', kind: 'project', archived: false }),
      makeRow({
        id: 'workstream:API',
        kind: 'workstream',
        name: 'API',
        cells: [{ done: 4, planned: 2 }],
      }),
      makeRow({ id: 'project:Old', name: 'Old', archived: true }),
      makeRow({
        id: 'unlinked',
        kind: 'unlinked',
        name: 'Unlinked',
        cells: [{ done: 0, planned: 0 }],
      }),
    ],
    goals: [makeGoal({ children: [child] })],
    todayAt: {
      year: '2026',
      quarter: '2026-Q4',
      month: '2026-12',
      week: '2026-W49',
      day: '2026-12-01',
    },
    focusAt: {
      year: '2026',
      quarter: '2026-Q4',
      month: '2026-12',
      week: '2026-W49',
      day: '2026-12-01',
    },
    vaultName: 'Life',
    ...overrides,
  };
}

describe('PlansStore', () => {
  beforeAll(() => {
    initAngularTestEnv();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('hydrates from UrlHashService, loads plans, writes hash, and computes derived state', () => {
    const view = makePlansView();
    const api = { getPlans: vi.fn(() => of(view)) };
    const urlHash = {
      readHash: vi.fn(() => '#span=2026-Q4&by=month&archived=1'),
      readParam: vi.fn(() => null),
      replaceHash: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        ...provideTestBase(),
        { provide: PlansApi, useValue: api },
        { provide: UrlHashService, useValue: urlHash },
        { provide: ShellStore, useValue: { refreshCount: vi.fn(() => 0) } },
        PlansStore,
      ],
    });

    const store = TestBed.inject(PlansStore);
    TestBed.tick();

    expect(api.getPlans).toHaveBeenCalledWith({
      span: '2026-Q4',
      by: 'month',
    });
    expect(store.archived()).toBe(true);
    expect(store.visibleRows().map((r) => r.id)).toEqual([
      'project:Alpha',
      'workstream:API',
      'project:Old',
    ]);
    expect(store.maxDoneWeight()).toBe(4);
    expect(urlHash.replaceHash).toHaveBeenCalled();

    store.toggleArchived();
    expect(store.visibleRows().map((r) => r.id)).toEqual([
      'project:Alpha',
      'workstream:API',
    ]);

    store.select({ kind: 'goal', goal: view.goals[0] });
    expect([...store.litRowIds()]).toEqual(['project:Alpha', 'workstream:API']);
    expect(store.selectedGoalStatusCounts()).toEqual([
      { status: 'met', count: 1 },
    ]);
    expect(store.pinsFor('workstream:API', view.columns[0])).toHaveLength(1);
  });

  it('cancels overlapping loads and normalizes HTTP errors', async () => {
    const first$ = new Subject<PlansViewDto>();
    const second$ = new Subject<PlansViewDto>();
    let calls = 0;
    const api = {
      getPlans: vi.fn(() => {
        calls += 1;
        if (calls === 1) return first$;
        if (calls === 2) return second$;
        return throwError(
          () =>
            new HttpErrorResponse({
              status: 400,
              error: { error: 'Invalid span' },
            }),
        );
      }),
    };
    const urlHash = {
      readHash: vi.fn(() => ''),
      readParam: vi.fn(() => null),
      replaceHash: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        ...provideTestBase(),
        { provide: PlansApi, useValue: api },
        { provide: UrlHashService, useValue: urlHash },
        { provide: ShellStore, useValue: { refreshCount: vi.fn(() => 0) } },
        PlansStore,
      ],
    });

    const store = TestBed.inject(PlansStore);
    TestBed.tick();

    const p2 = store.load();
    second$.next(makePlansView({ next: '2027-Q2' }));
    second$.complete();
    first$.next(makePlansView({ next: 'STALE' }));
    first$.complete();
    await p2;

    expect(store.data()?.next).toBe('2027-Q2');

    await store.load();
    expect(store.error()).toBe('Invalid span');
    expect(store.loading()).toBe(false);
  });
});
