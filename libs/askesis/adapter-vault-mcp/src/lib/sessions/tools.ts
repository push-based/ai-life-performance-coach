import type { VaultClient } from '../client/vault-client.js';
import { type Tier, type Verdict } from '../shared/schemas.js';
import { RecordSessionResult, Tier2Payload } from './schemas.js';

export type SessionItemInput = (
  { note: string; askesis_id?: never } | { askesis_id: string; note?: never }
) & {
  challenge?: string;
  answer?: string;
  verdict?: Verdict;
  gaps?: string[];
  next_review?: string;
  style?: string;
  generate?: {
    attempted_at: string;
    revealed_at: string;
    idk?: boolean;
    marks: { assertion: string; mark: string; correction?: string }[];
  };
  elaborate?: {
    answers: {
      kind: 'why' | 'connect' | 'apply';
      question: string;
      answer: string;
      links?: string[];
      named?: string;
    }[];
  };
  teach?: {
    turns: { role: 'learner' | 'student'; text: string }[];
    misconception: { assertion: number; text: string };
    misconception_corrected: boolean;
    unresolved_terms?: string[];
  };
};

export interface RecordSessionInput {
  kind?: 'spar' | 'generate' | 'elaborate' | 'teach';
  tier: Tier;
  date?: string;
  items: SessionItemInput[];
  execute?: boolean;
}

export class SessionTools {
  constructor(private readonly client: VaultClient) {}

  tier2Payload(
    sessionId: string,
    includeAssertions = false,
  ): Promise<Tier2Payload> {
    return this.client.call(
      'tier2_payload',
      {
        session_id: sessionId,
        ...(includeAssertions ? { include_assertions: true } : {}),
      },
      Tier2Payload,
    );
  }

  recordSession(input: RecordSessionInput): Promise<RecordSessionResult> {
    return this.client.call('record_session', input, RecordSessionResult);
  }
}
