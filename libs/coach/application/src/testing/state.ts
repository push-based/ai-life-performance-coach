import type {
  Clock,
  PendingJudgements,
  PendingSession,
} from '../lib/ports/state.js';

export class InMemoryPending implements PendingJudgements {
  readonly sessions: PendingSession[] = [];

  async list(): Promise<PendingSession[]> {
    return this.sessions.map((s) => ({ ...s, coachIds: [...s.coachIds] }));
  }

  async add(session: PendingSession): Promise<void> {
    await this.remove(session.sessionId);
    this.sessions.push(session);
  }

  async remove(sessionId: string): Promise<void> {
    const i = this.sessions.findIndex((s) => s.sessionId === sessionId);
    if (i >= 0) this.sessions.splice(i, 1);
  }
}

export class FixedClock implements Clock {
  private ticks = 0;

  constructor(public date: string) {}

  today(): string {
    return this.date;
  }

  now(): string {
    return new Date(
      Date.parse(`${this.date}T09:00:00.000Z`) + 1000 * this.ticks++,
    ).toISOString();
  }
}
