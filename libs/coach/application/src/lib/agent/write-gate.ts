import type { ToolDefinition } from '../ports/agent.js';

export interface ParsedWritePayload {
  executed: boolean;
  versions: Record<string, string>;
  errors: string[];
  warnings: string[];
  hasChanges: boolean;
  lines: string[];
}

export function sanitizeToolForModel(tool: ToolDefinition): ToolDefinition {
  if (tool.readOnly) return tool;
  const schema = { ...tool.inputSchema };
  if (
    schema['properties'] &&
    typeof schema['properties'] === 'object' &&
    !Array.isArray(schema['properties'])
  ) {
    const props = { ...(schema['properties'] as Record<string, unknown>) };
    delete props['execute'];
    delete props['versions'];
    schema['properties'] = props;
  }
  if (Array.isArray(schema['required'])) {
    schema['required'] = schema['required'].filter(
      (field) => field !== 'execute' && field !== 'versions',
    );
  }
  return { ...tool, inputSchema: schema };
}

export function stripWriteControlArgs(
  args: Record<string, unknown>,
): Record<string, unknown> {
  const { execute: _execute, versions: _versions, ...rest } = args;
  return rest;
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === 'string')
    : [];
}

function asStringRecord(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (typeof v === 'string') out[k] = v;
  }
  return out;
}

function formatEditEntry(entry: unknown): string[] {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return [];
  const e = entry as Record<string, unknown>;
  const note = typeof e['note'] === 'string' ? e['note'] : 'note';
  const fileLine = typeof e['fileLine'] === 'number' ? `:${e['fileLine']}` : '';
  const under = typeof e['under'] === 'string' ? ` (${e['under']})` : '';
  const out: string[] = [`${note}${fileLine}${under}`];
  const before = typeof e['before'] === 'string' ? e['before'] : '';
  const after = typeof e['after'] === 'string' ? e['after'] : '';
  if (before) {
    for (const line of before.split('\n')) out.push(`  - ${line}`);
  }
  if (after) {
    for (const line of after.split('\n')) out.push(`  + ${line}`);
  }
  return out;
}

function formatScheduledEntry(entry: unknown): string | null {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
  const s = entry as Record<string, unknown>;
  const note = typeof s['note'] === 'string' ? s['note'] : '';
  const after = typeof s['after'] === 'string' ? s['after'] : '';
  const task = typeof s['task'] === 'string' ? s['task'] : '';
  const line = after || task;
  if (!note && !line) return null;
  return note ? `  ${note}: ${line}` : `  ${line}`;
}

function formatMoveEntry(entry: unknown): string | null {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
  const m = entry as Record<string, unknown>;
  if (typeof m['from'] !== 'string' || typeof m['to'] !== 'string') return null;
  return `  move ${m['from']} -> ${m['to']}`;
}

export function formatWriteLines(data: Record<string, unknown>): string[] {
  const lines: string[] = [];

  if (Array.isArray(data['edits']) && data['edits'].length > 0) {
    for (const edit of data['edits']) {
      lines.push(...formatEditEntry(edit));
    }
  }

  if (typeof data['plan'] === 'string') {
    const label = data['creates'] === true ? 'create' : 'update';
    lines.push(`${label} ${data['plan']}`);
    for (const goal of asStringArray(data['addedGoals'])) {
      lines.push(`  + ${goal}`);
    }
    for (const task of asStringArray(data['addedAdHoc'])) {
      lines.push(`  + ${task}`);
    }
    for (const habit of asStringArray(data['addedHabits'])) {
      lines.push(`  + ${habit}`);
    }
    if (Array.isArray(data['scheduled'])) {
      for (const item of data['scheduled']) {
        const formatted = formatScheduledEntry(item);
        if (formatted) lines.push(formatted);
      }
    }
  }

  if (Array.isArray(data['days']) && data['days'].length > 0) {
    for (const day of data['days']) {
      if (day && typeof day === 'object' && !Array.isArray(day)) {
        lines.push(...formatWriteLines(day as Record<string, unknown>));
      }
    }
  }

  if (Array.isArray(data['slippedTasks']) && data['slippedTasks'].length > 0) {
    for (const item of data['slippedTasks']) {
      const formatted = formatScheduledEntry(item);
      if (formatted) lines.push(formatted);
    }
  }

  if (Array.isArray(data['slippedGoals']) && data['slippedGoals'].length > 0) {
    for (const goal of asStringArray(data['slippedGoals'])) {
      lines.push(`  + ${goal}`);
    }
  }

  if (Array.isArray(data['moves']) && data['moves'].length > 0) {
    for (const move of data['moves']) {
      const formatted = formatMoveEntry(move);
      if (formatted) lines.push(formatted);
    }
  }

  if (typeof data['session_file'] === 'string' && data['session_file']) {
    const kind = typeof data['kind'] === 'string' ? ` (${data['kind']})` : '';
    lines.push(`create ${data['session_file']}${kind}`);
    if (Array.isArray(data['items'])) {
      for (const item of data['items']) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
        const entry = item as Record<string, unknown>;
        const note = typeof entry['note'] === 'string' ? entry['note'] : '';
        const verdict =
          typeof entry['verdict'] === 'string' ? `: ${entry['verdict']}` : '';
        const nextReview =
          typeof entry['next_review'] === 'string'
            ? ` (next review ${entry['next_review']})`
            : '';
        if (note) lines.push(`  ${note}${verdict}${nextReview}`);
      }
    }
  }

  if (
    lines.length === 0 &&
    typeof data['path'] === 'string' &&
    data['path'].length > 0
  ) {
    lines.push(`create ${data['path']}`);
  }

  return lines;
}

export function parseWritePayload(text: string): ParsedWritePayload {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return {
      executed: false,
      versions: {},
      errors: [
        `Vault server returned non-JSON response: ${text.slice(0, 200)}`,
      ],
      warnings: [],
      hasChanges: false,
      lines: [],
    };
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      executed: false,
      versions: {},
      errors: ['Vault server returned an unexpected non-object response.'],
      warnings: [],
      hasChanges: false,
      lines: [],
    };
  }
  const data = raw as Record<string, unknown>;
  const executed = data['executed'] === true;
  const versions = asStringRecord(data['versions']);
  const errors = asStringArray(data['errors']);
  const warnings = asStringArray(data['warnings']);
  const lines = formatWriteLines(data);
  const hasNotice =
    typeof data['notice'] === 'string' && data['notice'].length > 0;
  const hasChanges =
    executed ||
    hasNotice ||
    lines.length > 0 ||
    Object.keys(versions).length > 0;

  return {
    executed,
    versions,
    errors,
    warnings,
    hasChanges,
    lines: lines.length > 0 ? lines : [text],
  };
}
