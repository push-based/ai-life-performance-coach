import {
  type AreaProfileInput,
  areaProfileOf,
  areaProfilePath,
  renderAreaProfile,
  type VaultNote,
  VaultTree,
} from '@askesis/vault-domain';
import { safeName } from '../shared/names.js';
import { hunk, read } from '../shared/note-edits.js';
import type {
  LearningProfileView,
  UpsertAreaProfilePlan,
} from './learning-types.js';

export function readAreaProfile(
  notes: VaultNote[],
  area = 'Learning',
): LearningProfileView | null {
  const trimmed = area.trim();
  if (!trimmed) return null;
  const expectedPath = areaProfilePath(trimmed);
  const note =
    notes.find((n) => n.areaProfile && n.path === expectedPath) ??
    notes.find((n) => {
      if (!n.areaProfile) return false;
      const parsed = areaProfileOf(n);
      return parsed?.fields.area?.toLowerCase() === trimmed.toLowerCase();
    });
  if (!note) return null;
  const parsed = areaProfileOf(note);
  if (!parsed) return null;
  return {
    path: note.path,
    area: parsed.fields.area ?? trimmed,
    weeklyCapacityHours: parsed.fields.weeklyCapacityHours,
    focusHorizon: parsed.fields.focusHorizon,
    priorities: parsed.fields.priorities,
    preferences: parsed.fields.preferences,
    preferredPlatforms: parsed.fields.preferredPlatforms,
    updated: parsed.fields.updated,
    body: note.body.trim(),
  };
}

export function planUpsertAreaProfile(
  tree: VaultTree,
  notes: VaultNote[],
  input: AreaProfileInput,
  date: string,
): UpsertAreaProfilePlan {
  const errors: string[] = [];
  const warnings: string[] = [];
  const empty = (): UpsertAreaProfilePlan => ({
    path: null,
    errors,
    warnings,
    edits: [],
    originals: {},
    writes: {},
    created: [],
  });

  const area = safeName(input.area ?? '');
  if (!area) {
    errors.push('area must be a valid non-empty area name');
    return empty();
  }
  if (
    input.weekly_capacity_hours !== undefined &&
    input.weekly_capacity_hours !== null &&
    (!Number.isFinite(input.weekly_capacity_hours) ||
      input.weekly_capacity_hours < 0)
  ) {
    errors.push('weekly_capacity_hours must be a non-negative number');
  }
  if (errors.length) return empty();

  const path = areaProfilePath(area);
  const existing = notes.find((n) => n.path === path);
  const rendered = renderAreaProfile({ ...input, area }, date);
  const originals: Record<string, string> = {};
  const writes: Record<string, string> = {};
  const created: string[] = [];

  if (existing && tree.exists(path)) {
    const before = read(tree, path);
    originals[path] = before;
    if (before !== rendered) writes[path] = rendered;
  } else {
    writes[path] = rendered;
    created.push(path);
  }

  const edits = Object.entries(writes).flatMap(([p, after]) =>
    hunk(p, originals[p] ?? '', after, 0),
  );

  return {
    path,
    errors,
    warnings,
    edits,
    originals,
    writes,
    created,
  };
}
