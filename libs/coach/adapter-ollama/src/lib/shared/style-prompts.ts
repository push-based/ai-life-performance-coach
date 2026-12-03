import type { Note } from '@ai-coach/domain';
import { type ChatMessage, graderPrompt, wrapNote } from './prompts.js';

export function classifyMessages(note: Note, nonce: string): ChatMessage[] {
  return [
    { role: 'system', content: graderPrompt(nonce) },
    {
      role: 'user',
      content: [
        'Classify this note.',
        '1. An overview, essay, introduction or book chapter that makes an argument or tells a story.',
        '2. A technical explanation of how a system, algorithm or process works, step by step.',
        'Reply with only the number: 1 or 2.',
        '',
        wrapNote(note, nonce),
      ].join('\n'),
    },
  ];
}
