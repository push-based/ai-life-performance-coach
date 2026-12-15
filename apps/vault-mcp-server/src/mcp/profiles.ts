export const TOOL_PROFILES = {
  planning: [
    'planning_overview',
    'plan_period',
    'plan_days',
    'add_tasks',
    'add_habits',
    'update_task',
    'set_frontmatter',
    'edit_note',
    'roll_over',
    'review_period',
    'read_note',
    'list_notes',
    'search',
  ],
  organizing: [
    'planning_overview',
    'read_note',
    'list_notes',
    'search',
    'capture',
    'file_note',
    'create_workstream',
    'add_tasks',
    'update_task',
    'set_frontmatter',
    'edit_note',
    'harvest_workstream',
    'archive_project',
    'init_vault',
  ],
  filing: [
    'list_notes',
    'read_note',
    'search',
    'vault_graph',
    'init_vault',
    'capture',
    'file_note',
    'archive_project',
  ],
  source: [
    'list_notes',
    'read_note',
    'search',
    'list_raw',
    'convert_raw',
    'reading_progress',
    'mark_read',
    'write_summary',
    'find_passages',
    'marked_passages',
    'create_concept',
    'extend_concept',
    'add_reading_notes',
    'write_structure',
  ],
  progress: [
    'list_notes',
    'read_note',
    'search',
    'climb',
    'rebuild_climb',
    'due_for_review',
    'list_topics',
  ],
  learn: [
    'list_notes',
    'read_note',
    'search',
    'climb',
    'list_topics',
    'record_session',
  ],
  exam: [
    'list_notes',
    'read_note',
    'search',
    'climb',
    'due_for_review',
    'record_session',
    'tier2_payload',
  ],
  teach: [
    'list_notes',
    'read_note',
    'search',
    'climb',
    'record_session',
    'save_guideline',
  ],
  reading: [
    'list_notes',
    'read_note',
    'search',
    'vault_graph',
    'list_raw',
    'convert_raw',
    'reading_progress',
    'mark_read',
    'write_summary',
    'find_passages',
    'marked_passages',
    'create_concept',
    'extend_concept',
    'add_reading_notes',
    'write_structure',
    'list_topics',
    'due_for_review',
    'climb',
    'rebuild_climb',
    'record_session',
    'tier2_payload',
    'save_guideline',
  ],
} as const;

export type ToolProfile = keyof typeof TOOL_PROFILES;

export const TOOL_PROFILE_NAMES = Object.keys(TOOL_PROFILES) as ToolProfile[];

export const isToolProfile = (name: string): name is ToolProfile =>
  name in TOOL_PROFILES;

export function profileAllows(
  profile: ToolProfile | undefined,
  tool: string,
): boolean {
  return (
    profile === undefined ||
    (TOOL_PROFILES[profile] as readonly string[]).includes(tool)
  );
}
