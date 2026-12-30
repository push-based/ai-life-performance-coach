export {
  DEFAULT_OLLAMA_HOST,
  DEFAULT_CONTEXT_WINDOW,
  MAX_SENTENCE,
  OfflineViolationError,
  assertLoopback,
  firstSentence,
  usable,
  cleanSentence,
  OllamaClient,
  type OllamaOptions,
  type SentenceKind,
} from './ollama-client.js';

export {
  plainLinks,
  plainQuotes,
  wrapNote,
  systemPrompt,
  graderPrompt,
  type ChatMessage,
} from './prompts.js';

export { OllamaStyleClassifier } from './ollama-style-classifier.js';

export { classifyMessages } from './style-prompts.js';
