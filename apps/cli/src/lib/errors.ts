import type { CoachingStyle } from '@ai-coach/domain';

export class UsageError extends Error {
  override readonly name = 'UsageError';
}

export interface CommandOptions {
  style?: CoachingStyle;
  freeRecall?: boolean;
  rebuild?: boolean;
}
