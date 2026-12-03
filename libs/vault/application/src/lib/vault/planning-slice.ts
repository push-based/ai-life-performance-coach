import { planning } from '@ai-coach/vault-domain';
import { localDate } from '../record/index.js';
import { periodAt, planDays, planPeriod } from '../plans/index.js';
import {
  addHabits,
  addTasks,
  createWorkstream,
  editNote,
  setFrontmatter,
  updateTasks,
} from '../note-edits/index.js';
import { rollOver } from '../plans/rollover.js';
import { planningOverview } from '../plans/overview.js';
import { reviewPeriod } from '../plans/review.js';
import { executeHarvest, harvestWorkstream } from '../harvest/harvest.js';
import { plansView } from '../plans/plans-view.js';
import type { Vault } from './types.js';
import { applyNoteWrites, type VaultRuntime } from './helpers.js';

export function createPlanningSlice(
  rt: VaultRuntime,
): Pick<
  Vault,
  | 'planning'
  | 'planningOverview'
  | 'planPeriod'
  | 'planDays'
  | 'rollOver'
  | 'updateTasks'
  | 'addTasks'
  | 'addHabits'
  | 'setFrontmatter'
  | 'editNote'
  | 'createWorkstream'
  | 'reviewPeriod'
  | 'harvestWorkstream'
  | 'plansView'
> {
  const { store } = rt.deps;

  return {
    planning: async () => planning(...(await rt.snapshot())),
    planningOverview: async (opts) =>
      planningOverview(planning(...(await rt.snapshot())), opts),
    async planPeriod(input, execute, versions) {
      const plan = planPeriod(...(await rt.snapshot()), input);
      return applyNoteWrites(
        rt.deps,
        { ...plan, created: plan.creates ? [plan.plan] : [] },
        execute,
        versions,
      );
    },
    planDays: async (days, execute, versions) =>
      applyNoteWrites(
        rt.deps,
        planDays(...(await rt.snapshot()), days),
        execute,
        versions,
      ),
    async updateTasks(updates, execute, versions) {
      const plan = updateTasks(
        ...(await rt.snapshot()),
        updates,
        localDate(rt.now()),
      );
      if (execute && !versions && updates.some((u) => u.line !== undefined)) {
        plan.errors.push(
          'a task addressed by line is updated only with the versions its preview returned, so a line that moved is not changed',
        );
      }
      return applyNoteWrites(rt.deps, plan, execute, versions);
    },
    addTasks: async (input, execute, versions) =>
      applyNoteWrites(
        rt.deps,
        addTasks(...(await rt.snapshot()), input),
        execute,
        versions,
      ),
    addHabits: async (input, execute, versions) =>
      applyNoteWrites(
        rt.deps,
        addHabits(...(await rt.snapshot()), input),
        execute,
        versions,
      ),
    setFrontmatter: async (note, set, execute, versions) =>
      applyNoteWrites(
        rt.deps,
        setFrontmatter(...(await rt.snapshot()), note, set),
        execute,
        versions,
      ),
    editNote: async (input, execute, versions) =>
      applyNoteWrites(
        rt.deps,
        editNote(...(await rt.snapshot()), input),
        execute,
        versions,
      ),
    createWorkstream: async (input, execute, versions) =>
      applyNoteWrites(
        rt.deps,
        createWorkstream(...(await rt.snapshot()), input),
        execute,
        versions,
      ),
    async plansView(span, by) {
      const today = localDate(rt.now());
      return plansView(
        ...(await rt.snapshot()),
        span || periodAt('quarter', today).period,
        by || 'week',
        today,
      );
    },
    async harvestWorkstream(project, workstream, packets, execute) {
      const plan = harvestWorkstream(
        ...(await rt.snapshot()),
        project,
        workstream,
        packets,
        localDate(rt.now()),
      );
      const { writes, updates: _updates, ...shown } = plan;
      const ok =
        execute &&
        !plan.errors.length &&
        !plan.collisions.length &&
        plan.packets.length > 0;
      if (ok) await executeHarvest(store, plan);
      return { ...shown, contents: writes, executed: ok };
    },
    reviewPeriod: async (period, today) =>
      reviewPeriod(
        ...(await rt.snapshot()),
        period,
        today ?? localDate(rt.now()),
      ),
    rollOver: async (period, execute, versions) =>
      applyNoteWrites(
        rt.deps,
        rollOver(...(await rt.snapshot()), period),
        execute,
        versions,
      ),
  };
}
