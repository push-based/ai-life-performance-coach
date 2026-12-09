import type { DecisionRankRequest } from '@ai-coach/application';
import type { DecisionCandidate } from '@ai-coach/domain';

export const DECISION_QUESTION_KEY = 'decision';

export interface BasalChoiceQuestion {
  type: 'choice';
  instructions: string;
  criteria: Record<string, string>;
}

export interface BasalRankCandidate {
  key: string;
  text: string;
}

export interface BasalRankQuestion {
  type: 'rank';
  instructions: string;
  candidates: BasalRankCandidate[];
  top: number;
}

export type BasalQuestion = BasalChoiceQuestion | BasalRankQuestion;

export interface BasalRequestPayload {
  state: string;
  lang?: string;
  questions: Record<string, BasalQuestion>;
}

export function normalizeBasalLang(language?: string): string | undefined {
  if (!language) return undefined;
  const lower = language.trim().toLowerCase();
  if (!lower) return undefined;
  if (
    lower === 'pl' ||
    lower === 'polish' ||
    lower === 'polski' ||
    lower.startsWith('pl-') ||
    lower.startsWith('pl_')
  ) {
    return 'pl';
  }
  if (
    lower === 'en' ||
    lower === 'english' ||
    lower === 'angielski' ||
    lower.startsWith('en-') ||
    lower.startsWith('en_')
  ) {
    return 'en';
  }
  if (/^[a-z]{2}$/.test(lower)) {
    return lower;
  }
  return undefined;
}

function formatCandidateDescription(candidate: DecisionCandidate): string {
  return candidate.details
    ? `${candidate.label} — ${candidate.details}`
    : candidate.label;
}

function buildBasalState(request: DecisionRankRequest): string {
  if (request.vaultContext) {
    return request.criteria
      ? `Decision criteria: ${request.criteria}\n\n${request.vaultContext}`
      : request.vaultContext;
  }
  if (request.criteria) {
    return request.criteria;
  }
  return `Candidates: ${request.candidates.map((c) => c.label).join(', ')}`;
}

export function buildBasalPayload(
  request: DecisionRankRequest,
  maxChoiceOptions: number,
): BasalRequestPayload {
  const lang = normalizeBasalLang(request.language);
  const state = buildBasalState(request);

  const question: BasalQuestion =
    request.candidates.length <= maxChoiceOptions
      ? {
          type: 'choice',
          instructions: request.criteria ?? 'Choose the best option.',
          criteria: Object.fromEntries(
            request.candidates.map((candidate) => [
              candidate.id,
              formatCandidateDescription(candidate),
            ]),
          ),
        }
      : {
          type: 'rank',
          instructions: request.criteria
            ? `Does {candidate} best satisfy: ${request.criteria}?`
            : 'Is {candidate} the best option to choose?',
          candidates: request.candidates.map((candidate) => ({
            key: candidate.id,
            text: formatCandidateDescription(candidate),
          })),
          top: maxChoiceOptions,
        };

  return {
    state,
    ...(lang ? { lang } : {}),
    questions: {
      [DECISION_QUESTION_KEY]: question,
    },
  };
}
