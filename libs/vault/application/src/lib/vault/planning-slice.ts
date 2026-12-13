import { periodAt, planning } from '@ai-coach/vault-domain';
import { localDate } from '../climb/record-types.js';
import { addHabits } from '../planning/add-habits.js';
import { addTasks } from '../planning/add-tasks.js';
import { createWorkstream } from '../planning/create-workstream.js';
import { executeHarvest, harvestWorkstream } from '../planning/harvest.js';
import { planningOverview } from '../planning/overview.js';
import { planDays, planPeriod } from '../planning/plan-period.js';
import { plansView } from '../planning/plans-view.js';
import { reviewPeriod } from '../planning/review.js';
import { rollOver } from '../planning/rollover.js';
import { updateTasks } from '../planning/update-tasks.js';
import { applyNoteWrites, type VaultRuntime } from './helpers.js';
import type { Vault } from './types.js';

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
    rollOver: async (period, execute, versions) =>
      applyNoteWrites(
        rt.deps,
        rollOver(...(await rt.snapshot()), period),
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
    createWorkstream: async (input, execute, versions) =>
      applyNoteWrites(
        rt.deps,
        createWorkstream(...(await rt.snapshot()), input),
        execute,
        versions,
      ),
    reviewPeriod: async (period, today) =>
      reviewPeriod(
        ...(await rt.snapshot()),
        period,
        today ?? localDate(rt.now()),
      ),
    async harvestWorkstream(project, workstream, packet, execute) {
      const plan = harvestWorkstream(
        ...(await rt.snapshot()),
        project,
        workstream,
        packet,
        localDate(rt.now()),
      );
      const { writes, updates, ...shown } = plan;
      const packetFolder = plan.packet?.folder;
      const contents: Record<string, string> = { ...writes };
      if (packetFolder) {
        for (const [k, v] of Object.entries(updates)) {
          if (k.startsWith(`${packetFolder}/`)) contents[k] = v;
        }
      }
      const ok =
        execute &&
        !plan.errors.length &&
        !plan.collisions.length &&
        plan.packet !== null;
      if (ok) await executeHarvest(store, plan);
      return { ...shown, contents, executed: ok };
    },
    async plansView(span, by) {
      const today = localDate(rt.now());
      return plansView(
        ...(await rt.snapshot()),
        span || periodAt('quarter', today).period,
        by || 'week',
        today,
      );
    },
  };
}
