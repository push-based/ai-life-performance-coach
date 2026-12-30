import {
  type NoteRef,
  type PracticeDraft,
  type RecordedPractice,
  type RecordedSession,
  type SessionDraft,
  type SessionLog,
} from '@askesis/application';
import { tier2Payload, type Tier2Payload } from '@askesis/domain';
import type { VaultClient } from '../client/vault-client.js';
import { translate } from '../shared/translate.js';
import { SessionTools, type SessionItemInput } from './tools.js';

export class McpSessionLog implements SessionLog {
  private readonly tools: SessionTools;

  constructor(client: VaultClient) {
    this.tools = new SessionTools(client);
  }

  async record(
    draft: SessionDraft,
    execute: boolean,
  ): Promise<RecordedSession> {
    const result = await this.tools
      .recordSession({
        tier: draft.tier,
        date: draft.date,
        execute,
        items: draft.items.map((item) => {
          const fields = {
            challenge: item.challenge,
            answer: item.answer,
            verdict: item.verdict,
            gaps: item.gaps,
            next_review: item.nextReview,
            ...(item.style ? { style: item.style } : {}),
          };
          return 'coachId' in item.note
            ? { askesis_id: item.note.coachId, ...fields }
            : { note: item.note.path, ...fields };
        }),
      })
      .catch(translate);
    return {
      executed: result.executed,
      sessionId: result.session_id,
      items: result.items.map((i) => ({
        notePath: i.note,
        coachId: i.askesis_id ?? '',
        verdict: i.verdict === 'pass' ? 'pass' : 'fail',
        nextReview: i.next_review ?? draft.date,
      })),
    };
  }

  async practise(
    draft: PracticeDraft,
    execute: boolean,
  ): Promise<RecordedPractice> {
    const ref = (note: NoteRef) =>
      'coachId' in note ? { askesis_id: note.coachId } : { note: note.path };
    const review = (nextReview?: string) =>
      nextReview ? { next_review: nextReview } : {};
    const items: SessionItemInput[] =
      draft.kind === 'generate'
        ? draft.items.map((i) => ({
            ...ref(i.note),
            challenge: i.challenge,
            answer: i.answer,
            ...review(i.nextReview),
            generate: {
              attempted_at: i.attemptedAt,
              revealed_at: i.revealedAt,
              idk: i.idk,
              marks: i.marks,
            },
          }))
        : draft.kind === 'elaborate'
          ? draft.items.map((i) => ({
              ...ref(i.note),
              ...review(i.nextReview),
              elaborate: {
                answers: i.answers.map((a) => ({
                  kind: a.kind,
                  question: a.question,
                  answer: a.answer,
                  ...(a.links.length ? { links: a.links } : {}),
                  ...(a.named ? { named: a.named } : {}),
                })),
              },
            }))
          : draft.items.map((i) => ({
              ...ref(i.note),
              verdict: i.verdict,
              gaps: i.gaps,
              next_review: i.nextReview,
              teach: {
                turns: i.turns,
                misconception: i.misconception,
                misconception_corrected: i.corrected,
                unresolved_terms: i.unresolvedTerms,
              },
            }));
    const result = await this.tools
      .recordSession({
        kind: draft.kind,
        tier: draft.kind === 'teach' ? draft.tier : 1,
        date: draft.date,
        execute,
        items,
      })
      .catch(translate);
    return {
      executed: result.executed,
      sessionId: result.session_id,
      warnings: result.warnings,
      items: result.items.map((i) => ({
        notePath: i.note,
        coachId: i.askesis_id,
      })),
    };
  }

  async tier2Payload(
    sessionId: string,
    options: { includeAssertions?: boolean } = {},
  ): Promise<Tier2Payload> {
    const include = options.includeAssertions === true;
    const raw = await this.tools
      .tier2Payload(sessionId, include)
      .catch(translate);
    return tier2Payload(
      {
        items: raw.items.map(({ core_assertions, ...item }) =>
          include && core_assertions
            ? { ...item, coreAssertions: core_assertions }
            : item,
        ),
      },
      { allowAssertions: include },
    );
  }
}
