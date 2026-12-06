import { randomBytes } from 'node:crypto';
import {
  UnavailableError,
  UnusableReplyError,
  type DecisionModel,
  type DecisionRankReply,
  type DecisionRankRequest,
} from '@ai-coach/application';
import {
  classifyDecisionEndpoint,
  DecisionPrivacyError,
  type DecisionEndpointLocality,
} from '@ai-coach/domain';
import { z } from 'zod';
import { buildBasalMessages, type ChatMessage } from './basal-prompts.js';

export const DEFAULT_BASAL_HOST = 'http://127.0.0.1:8080';
export const DEFAULT_BASAL_MODEL = 'basal-3.0';

export interface BasalOptions {
  model?: string;
  host?: string;
  apiKey?: string;
  temperature?: number;
  timeoutMs?: number;
  fetch?: typeof fetch;
  nonce?: () => string;
}

const ChatCompletionResponse = z.object({
  model: z.string().optional(),
  choices: z
    .array(
      z.object({
        message: z.object({
          content: z.string().nullable(),
        }),
      }),
    )
    .min(1),
});

const RankedPayload = z.object({
  ranked: z
    .array(
      z.object({
        id: z.string().min(1),
        score: z.number().finite(),
        rationale: z.string().min(1),
      }),
    )
    .min(1),
});

function resolveChatCompletionsUrl(host: string): URL {
  const base = new URL(host);
  const trimmedPath = base.pathname.replace(/\/+$/, '');
  if (trimmedPath.endsWith('/v1/chat/completions')) {
    return base;
  }
  if (trimmedPath.endsWith('/v1')) {
    return new URL(`${trimmedPath}/chat/completions`, base.origin);
  }
  return new URL(`${trimmedPath}/v1/chat/completions`, base.origin);
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fenced ? fenced[1]!.trim() : trimmed;
}

export class BasalDecisionModel implements DecisionModel {
  readonly provider = 'basal';
  readonly endpoint: string;
  private readonly locality: DecisionEndpointLocality;
  private readonly completionsUrl: URL;
  private readonly model: string;

  constructor(private readonly options: BasalOptions = {}) {
    const rawHost = options.host ?? DEFAULT_BASAL_HOST;
    this.locality = classifyDecisionEndpoint(rawHost);
    this.completionsUrl = resolveChatCompletionsUrl(rawHost);
    this.endpoint = new URL(rawHost).origin;
    this.model = options.model ?? DEFAULT_BASAL_MODEL;
  }

  async rank(request: DecisionRankRequest): Promise<DecisionRankReply> {
    if (this.locality === 'remote' && request.vaultContext) {
      throw new DecisionPrivacyError(
        `Private vault context cannot be sent to a remote decision-model endpoint (${this.endpoint}).`,
      );
    }

    const nonce = this.options.nonce?.() ?? randomBytes(8).toString('hex');
    const messages = buildBasalMessages(request, nonce);

    let lastError = '';
    for (let attempt = 0; attempt < 2; attempt++) {
      const { content, model } = await this.chat(messages);
      let data: unknown;
      try {
        data = JSON.parse(stripJsonFences(content));
      } catch {
        lastError = `not JSON: ${content.slice(0, 200)}`;
        continue;
      }
      const parsed = RankedPayload.safeParse(data);
      if (parsed.success) {
        return {
          model: model ?? this.model,
          ranked: parsed.data.ranked,
        };
      }
      lastError = parsed.error.message;
    }

    throw new UnusableReplyError(
      this.provider,
      `Basal gave an unusable ranking reply: ${lastError}`,
    );
  }

  private async chat(
    messages: ChatMessage[],
  ): Promise<{ content: string; model?: string }> {
    const doFetch = this.options.fetch ?? fetch;
    const headers: Record<string, string> = {
      'content-type': 'application/json',
    };
    if (this.options.apiKey) {
      headers['authorization'] = `Bearer ${this.options.apiKey}`;
    }

    let response: Response;
    try {
      response = await doFetch(this.completionsUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: this.model,
          messages,
          response_format: { type: 'json_object' },
          temperature: this.options.temperature ?? 0.2,
          stream: false,
        }),
        signal: AbortSignal.timeout(this.options.timeoutMs ?? 60_000),
      });
    } catch (err) {
      throw new UnavailableError(
        this.provider,
        `Basal is not reachable at ${this.completionsUrl.origin}: ${(err as Error).message}`,
        { cause: err },
      );
    }

    if (!response.ok) {
      throw new UnavailableError(
        this.provider,
        `Basal answered ${response.status}: ${(await response.text()).slice(0, 300)}`,
      );
    }

    let rawJson: unknown;
    try {
      rawJson = await response.json();
    } catch (err) {
      throw new UnusableReplyError(
        this.provider,
        `Basal returned non-JSON HTTP body: ${(err as Error).message}`,
      );
    }

    const parsed = ChatCompletionResponse.safeParse(rawJson);
    if (!parsed.success) {
      throw new UnusableReplyError(
        this.provider,
        `Unexpected Basal response: ${parsed.error.message}`,
      );
    }

    const content = parsed.data.choices[0]?.message.content;
    if (!content) {
      throw new UnusableReplyError(
        this.provider,
        'Basal returned an empty message content.',
      );
    }

    return { content, model: parsed.data.model };
  }
}
