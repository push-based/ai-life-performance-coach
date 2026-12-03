import type { HabitDefinition } from './habits.js';
import type { PlanRef, Status, WorkstreamStatus } from './plan-paths.js';
import type { Task } from './parse-tasks.js';

export interface Workstream {
  name: string;
  project: string;
  path: string;
  note: string | null;
  status: WorkstreamStatus | null;
  notes: string[];
}

export interface Project {
  name: string;
  folder: string;
  note: string | null;
  status: Status | null;
  deadline: string | null;
  doneWhen: string | null;
  workstreams: Workstream[];
  packets: string[];
  archived: boolean;
}

export interface Area {
  name: string;
  path: string;
  note: string | null;
  status: Status | null;
  notes: string[];
}

export interface Plan extends PlanRef {
  path: string;
  title: string;
}

export interface Owner {
  project: string | null;
  workstream: string | null;
  area: string | null;
}

export interface OwnedTask extends Task {
  owner: Owner;
  plan: PlanRef | null;
}

export interface Habit extends HabitDefinition {
  note: string;
  owner: Owner;
}

export interface Planning {
  projects: Project[];
  areas: Area[];
  plans: Plan[];
  habits: Habit[];
  tasks: OwnedTask[];
  warnings: string[];
}
