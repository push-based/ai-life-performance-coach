import {
  UnavailableError,
  UnusableReplyError,
  type DecisionModel,
  type DecisionRankReply,
  type DecisionRankRequest,
} from '@ai-coach/application';
import {
  classifyDecisionEndpoint,
  DecisionError,
  DecisionPrivacyError,
  type DecisionEndpointLocality,
  type RawRankedItem,
} from '@ai-coach/domain';
import { z } from 'zod';
import {
  buildBasalPayload,
  DECISION_QUESTION_KEY,
  type BasalRequestPayload,
} from './basal-payload.js';

export const DEFAULT_BASAL_HOST = 'http://127.0.0.1:8080';
export const DEFAULT_BASAL_MODEL = 'basal-3.0';
export const DEFAULT_BASAL_MAX_CHOICE_OPTIONS = 20;

export interface BasalOptions {
  model?: string;
  host?: string;
  apiKey?: string;
  maxChoiceOptions?: number;
  timeoutMs?: number;
  fetch?: typeof fetch;
}

const ChoiceAnswer = z.object({
  type: z.literal('choice'),
  choice: z.string().min(1).optional(),
  probabilities: z.record(z.string().min(1), z.number().finite()),
  confidence: z.number().finite().optional(),
});

const RankAnswer = z.object({
  type: z.literal('rank'),
  ranking: z
    .array(
      z.object({
        key: z.string().min(1),
        score: z.number().finite(),
        choice: z.string().optional(),
        yes: z.number().finite().optional(),
      }),
    )
    .min(1),
  top: z.string().min(1).optional(),
});

const BasalAnswer = z.discriminatedUnion('type', [ChoiceAnswer, RankAnswer]);

const BasalResponse = z.object({
  model: z.string().min(1).optional(),
  answers: z.record(z.string(), z.unknown()),
});

function resolveBasalUrl(host: string): URL {
  const base = new URL(host);
  const trimmedPath = base.pathname.replace(/\/+$/, '');
  if (
    trimmedPath.endsWith('/v1/basal') ||
    trimmedPath.endsWith('/v1/systemone')
  ) {
    return base;
  }
  if (trimmedPath.endsWith('/v1')) {
    return new URL(`${trimmedPath}/basal`, base.origin);
  }
  return new URL(`${trimmedPath}/v1/basal`, base.origin);
}

function extractRankedItems(rawAnswer: unknown): RawRankedItem[] | string {
  const parsed = BasalAnswer.safeParse(rawAnswer);
  if (!parsed.success) {
    return parsed.error.message;
  }

  const answer = parsed.data;
  if (answer.type === 'choice') {
    const entries = Object.entries(answer.probabilities);
    if (entries.length === 0) {
      return 'Basal choice answer returned empty probabilities.';
    }
    return entries
      .map(([id, score]) => ({ id, score }))
      .sort((a, b) => b.score - a.score);
  }

  return answer.ranking
    .map((entry) => ({ id: entry.key, score: entry.score }))
    .sort((a, b) => b.score - a.score);
}

export class BasalDecisionModel implements DecisionModel {
  readonly provider = 'basal';
  readonly endpoint: string;
  private readonly locality: DecisionEndpointLocality;
  private readonly basalUrl: URL;
  private readonly model: string;
  private readonly maxChoiceOptions: number;

  constructor(private readonly options: BasalOptions = {}) {
    const rawHost = options.host ?? DEFAULT_BASAL_HOST;
    this.locality = classifyDecisionEndpoint(rawHost);
    this.basalUrl = resolveBasalUrl(rawHost);
    this.endpoint = new URL(rawHost).origin;
    this.model = options.model ?? DEFAULT_BASAL_MODEL;
    const maxChoice =
      options.maxChoiceOptions ?? DEFAULT_BASAL_MAX_CHOICE_OPTIONS;
    if (!Number.isInteger(maxChoice) || maxChoice < 2) {
      throw new DecisionError(
        `Basal maxChoiceOptions must be an integer >= 2, got ${maxChoice}`,
      );
    }
    this.maxChoiceOptions = maxChoice;
  }

  async rank(request: DecisionRankRequest): Promise<DecisionRankReply> {
    if (this.locality === 'remote' && request.vaultContext) {
      throw new DecisionPrivacyError(
        `Private vault context cannot be sent to a remote decision-model endpoint (${this.endpoint}).`,
      );
    }

    const payload = buildBasalPayload(request, this.maxChoiceOptions);
    const rawJson = await this.post(payload);

    const parsed = BasalResponse.safeParse(rawJson);
    if (!parsed.success) {
      throw new UnusableReplyError(
        this.provider,
        `Unexpected Basal response: ${parsed.error.message}`,
      );
    }

    const rawAnswer = parsed.data.answers[DECISION_QUESTION_KEY];
    if (rawAnswer === undefined) {
      throw new UnusableReplyError(
        this.provider,
        `Basal response is missing answers.${DECISION_QUESTION_KEY}.`,
      );
    }

    const extracted = extractRankedItems(rawAnswer);
    if (typeof extracted === 'string') {
      throw new UnusableReplyError(
        this.provider,
        `Basal gave an unusable decision answer: ${extracted}`,
      );
    }

    return {
      model: parsed.data.model ?? this.model,
      ranked: extracted,
    };
  }

  private async post(payload: BasalRequestPayload): Promise<unknown> {
    const doFetch = this.options.fetch ?? fetch;
    const headers: Record<string, string> = {
      'content-type': 'application/json',
    };
    if (this.options.apiKey) {
      headers['authorization'] = `Bearer ${this.options.apiKey}`;
    }

    let response: Response;
    try {
      response = await doFetch(this.basalUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(this.options.timeoutMs ?? 60_000),
      });
    } catch (err) {
      throw new UnavailableError(
        this.provider,
        `Basal is not reachable at ${this.basalUrl.origin}: ${(err as Error).message}`,
        { cause: err },
      );
    }

    if (!response.ok) {
      throw new UnavailableError(
        this.provider,
        `Basal answered ${response.status}: ${(await response.text()).slice(0, 300)}`,
      );
    }

    try {
      return await response.json();
    } catch (err) {
      throw new UnusableReplyError(
        this.provider,
        `Basal returned non-JSON HTTP body: ${(err as Error).message}`,
      );
    }
  }
}
