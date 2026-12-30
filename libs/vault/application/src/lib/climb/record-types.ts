import {
  type AssertionMark,
  type Elaboration,
  type SessionKind,
  type SessionRecord,
  type TeachTurn,
  type Tier,
  type VaultNote,
  VaultTree,
  type Verdict,
} from '@askesis/vault-domain';

export interface SessionItemInput {
  note?: string;
  askesis_id?: string;
  challenge?: string;
  answer?: string;
  verdict?: Verdict;
  gaps?: string[];
  next_review?: string;
  generate?: {
    attempted_at: string;
    revealed_at: string;
    idk?: boolean;
    marks: { assertion: string; mark: AssertionMark; correction?: string }[];
  };
  elaborate?: {
    answers: {
      kind: Elaboration['kind'];
      question: string;
      answer: string;
      links?: string[];
      named?: string;
    }[];
  };
  teach?: {
    turns: TeachTurn[];
    misconception: { assertion: number; text: string };
    misconception_corrected: boolean;
    unresolved_terms?: string[];
  };
}

export interface RecordSessionInput {
  kind?: SessionKind;
  tier: Tier;
  date?: string;
  items: SessionItemInput[];
}

export interface NoteChange {
  path: string;
  original: string;
  content: string;
}

export interface RecordPlan {
  errors: string[];
  warnings: string[];
  record: SessionRecord | null;
  sessionFile: string | null;
  newIds: { path: string; askesis_id: string }[];
  climbs: { path: string; climb: Record<string, string | null> }[];
  elaborations: { path: string; text: string }[];
  changes: NoteChange[];
}

export interface RecordContext {
  tree: VaultTree;
  notes: VaultNote[];
  sessions: SessionRecord[];
  now: Date;
  newSessionId: () => string;
  newCoachId: () => string;
  exists: (rel: string) => boolean;
}

export function localDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
