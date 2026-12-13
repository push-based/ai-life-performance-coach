import {
  ContextTooSmallError,
  UnavailableError,
  UnusableReplyError,
  type AgentMessage,
  type ToolCall,
  type ToolDefinition,
  type ToolModel,
  type ToolModelReply,
} from '@ai-coach/application';
import { z } from 'zod';
import {
  assertLoopback,
  DEFAULT_CONTEXT_WINDOW,
  DEFAULT_OLLAMA_HOST,
  type OllamaOptions,
} from '../shared/ollama-client.js';

const CHARS_PER_TOKEN = 3;
const REPLY_RESERVE = 1_024;
const DEFAULT_TOOL_TIMEOUT_MS = 180_000;

const OllamaToolCallSchema = z.object({
  id: z.string().optional(),
  function: z.object({
    name: z.string().min(1),
    arguments: z.union([z.record(z.string(), z.unknown()), z.string()]),
  }),
});

const OllamaToolChatResponse = z.object({
  message: z.object({
    role: z.string(),
    content: z.string().optional().default(''),
    tool_calls: z.array(OllamaToolCallSchema).optional(),
  }),
});

function parseToolArgs(
  raw: Record<string, unknown> | string,
  toolName: string,
): Record<string, unknown> {
  if (typeof raw !== 'string') return raw;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    throw new UnusableReplyError(
      'planning',
      `The local model sent malformed JSON arguments for ${toolName}: ${raw.slice(0, 200)}`,
    );
  }
  throw new UnusableReplyError(
    'planning',
    `The local model sent non-object arguments for ${toolName}.`,
  );
}

function toOllamaMessages(messages: readonly AgentMessage[]) {
  return messages.map((message) => {
    if (message.role === 'tool') {
      return {
        role: 'tool',
        tool_name: message.toolName,
        content: message.content,
      };
    }
    if (message.role === 'assistant' && message.toolCalls?.length) {
      return {
        role: 'assistant',
        content: message.content,
        tool_calls: message.toolCalls.map((call) => ({
          ...(call.id ? { id: call.id } : {}),
          function: {
            name: call.name,
            arguments: call.arguments,
          },
        })),
      };
    }
    return {
      role: message.role,
      content: message.content,
    };
  });
}

function toOllamaTools(tools: readonly ToolDefinition[]) {
  return tools.map((tool) => ({
    type: 'function' as const,
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.inputSchema,
    },
  }));
}

export class OllamaToolModel implements ToolModel {
  private readonly endpoint: URL;

  constructor(private readonly options: OllamaOptions) {
    this.endpoint = new URL(
      '/api/chat',
      assertLoopback(options.host ?? DEFAULT_OLLAMA_HOST),
    );
  }

  async chat(
    messages: readonly AgentMessage[],
    tools: readonly ToolDefinition[],
  ): Promise<ToolModelReply> {
    const contextWindow = this.options.contextWindow ?? DEFAULT_CONTEXT_WINDOW;
    const ollamaMessages = toOllamaMessages(messages);
    const ollamaTools = toOllamaTools(tools);
    const payload = JSON.stringify({
      model: this.options.model,
      messages: ollamaMessages,
      ...(ollamaTools.length > 0 ? { tools: ollamaTools } : {}),
      stream: false,
      options: {
        temperature: this.options.temperature ?? 0.2,
        num_ctx: contextWindow,
      },
    });

    const estimate = Math.ceil(payload.length / CHARS_PER_TOKEN);
    if (estimate > contextWindow - REPLY_RESERVE) {
      throw new ContextTooSmallError(
        `This planning session needs about ${estimate} tokens, but the local model context window is ${contextWindow}: raise ollama.contextWindow or OLLAMA_NUM_CTX`,
      );
    }

    const doFetch = this.options.fetch ?? fetch;
    let response: Response;
    try {
      response = await doFetch(this.endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: payload,
        signal: AbortSignal.timeout(
          this.options.timeoutMs ?? DEFAULT_TOOL_TIMEOUT_MS,
        ),
      });
    } catch (err) {
      throw new UnavailableError(
        'planning',
        `Ollama is not reachable at ${this.endpoint.origin}: ${(err as Error).message}`,
        { cause: err },
      );
    }

    if (!response.ok) {
      throw new UnavailableError(
        'planning',
        `Ollama answered ${response.status}: ${(await response.text()).slice(0, 300)}`,
      );
    }

    const parsed = OllamaToolChatResponse.safeParse(await response.json());
    if (!parsed.success) {
      throw new UnusableReplyError(
        'planning',
        `Unexpected Ollama response: ${parsed.error.message}`,
      );
    }

    const toolCalls: ToolCall[] = (parsed.data.message.tool_calls ?? []).map(
      (call) => ({
        ...(call.id ? { id: call.id } : {}),
        name: call.function.name,
        arguments: parseToolArgs(call.function.arguments, call.function.name),
      }),
    );

    return {
      content: parsed.data.message.content.trim(),
      toolCalls,
    };
  }
}
