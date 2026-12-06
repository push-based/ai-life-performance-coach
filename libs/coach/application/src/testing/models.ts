import type {
  ElaborationQuestions,
  FollowUp,
  Misconception,
  Exchange,
  MaterialItem,
  CoachingStyle,
  Note,
  SparringRules,
  Tier2Payload,
} from '@ai-coach/domain';
import { UnusableReplyError } from '../lib/shared/errors.js';
import type {
  ElaborationPartner,
  ElaborationRequest,
  FollowUpRequest,
  Judge,
  MisconceptionRequest,
  TeachPartner,
  JudgeReport,
  NextTurn,
  NextTurnRequest,
  ChallengeRequest,
  OpeningChallenge,
  RecallCheckRequest,
  StudyCheck,
  StudyPartner,
  StudyRequest,
  StyleClassifier,
  SparringPartner,
  DecisionModel,
  DecisionRankRequest,
  DecisionRankReply,
} from '../lib/ports/models.js';
import type {
  SynthesisPartner,
  IdeaProposal,
  StructurePartner,
  StructureQuestionRequest,
} from '../lib/ports/library.js';

export class ScriptedPartner implements SparringPartner {
  readonly challengeRequests: ChallengeRequest[] = [];
  readonly turnRequests: NextTurnRequest[] = [];
  readonly challenges: (string | OpeningChallenge | Error)[] = [];
  readonly turns: (NextTurn | Error)[] = [];
  readonly recallRequests: RecallCheckRequest[] = [];
  readonly covered: (string[] | Error)[] = [];

  async openingChallenge(request: ChallengeRequest): Promise<OpeningChallenge> {
    this.challengeRequests.push(structuredClone(request));
    const next = this.challenges.shift();
    if (next === undefined)
      throw new Error('ScriptedPartner ran out of challenges');
    if (next instanceof Error) throw next;
    return typeof next === 'string'
      ? {
          focus: "The note's central idea.",
          scope: [],
          jargon: [],
          challenge: next,
        }
      : next;
  }

  async nextTurn(request: NextTurnRequest): Promise<NextTurn> {
    this.turnRequests.push(structuredClone(request));
    const next = this.turns.shift();
    if (next === undefined) throw new Error('ScriptedPartner ran out of turns');
    if (next instanceof Error) throw next;
    return next;
  }

  async coveredAssertions(request: RecallCheckRequest): Promise<string[]> {
    this.recallRequests.push(structuredClone(request));
    const next = this.covered.shift();
    if (next === undefined)
      throw new Error('ScriptedPartner ran out of recall checks');
    if (next instanceof Error) throw next;
    return next;
  }
}

export class ScriptedJudge implements Judge {
  readonly payloads: Tier2Payload[] = [];
  readonly reports: JudgeReport[] = [];

  async judge(payload: Tier2Payload): Promise<JudgeReport> {
    this.payloads.push(payload);
    const next = this.reports.shift();
    if (!next) throw new Error('ScriptedJudge ran out of reports');
    return next;
  }
}

export class ScriptedStudyPartner implements StudyPartner {
  readonly hints: string[] = [];
  readonly quotes: string[] = [];
  readonly checks: StudyCheck[] = [];
  readonly checked: string[] = [];

  readonly hintedFrom: string[] = [];
  readonly failing = new Set<string>();
  readonly requests: StudyRequest[] = [];
  readonly styles: string[] = [];

  async clue(request: StudyRequest): Promise<string> {
    if (this.failing.has('clue'))
      throw new UnusableReplyError('study partner', 'unusable');
    this.styles.push(request.style);
    return `Clue for ${request.gap}`;
  }

  async hint(request: StudyRequest): Promise<string> {
    if (this.failing.has('hint'))
      throw new UnusableReplyError('study partner', 'unusable');
    this.hintedFrom.push(request.note.title);
    return this.hints.shift() ?? `Hint about ${request.gap}?`;
  }

  async quote(_request: StudyRequest): Promise<string> {
    return this.quotes.shift() ?? '';
  }

  async check(
    request: StudyRequest & { explanation: string },
  ): Promise<StudyCheck> {
    this.requests.push(request);
    if (this.failing.has('check'))
      throw new UnusableReplyError('study partner', 'unusable');
    this.checked.push(request.explanation);
    const next = this.checks.shift();
    if (!next) throw new Error('ScriptedStudyPartner ran out of checks');
    return next;
  }
}

export class FixedClassifier implements StyleClassifier {
  readonly classified: string[] = [];

  constructor(private readonly style: CoachingStyle = 'feynman') {}

  async classify(note: Note, _rules: SparringRules): Promise<CoachingStyle> {
    this.classified.push(note.title);
    return this.style;
  }
}

export class ScriptedSynthesisPartner implements SynthesisPartner {
  ideas: IdeaProposal[] | Error = [];
  questions: string[] | Error = [];
  assertions: string[] | Error = [];
  buzzwords: string[] | Error = [];
  readonly seen: { summary?: string; answers?: readonly Exchange[] }[] = [];

  private reply<T>(value: T | Error): T {
    if (value instanceof Error) throw value;
    return value;
  }

  async proposeIdeas(_request: {
    material: readonly MaterialItem[];
  }): Promise<IdeaProposal[]> {
    return this.reply(this.ideas);
  }

  async gapQuestions(request: { summary: string }): Promise<string[]> {
    this.seen.push({ summary: request.summary });
    return this.reply(this.questions);
  }

  async draftAssertions(request: {
    summary: string;
    answers: readonly Exchange[];
  }): Promise<string[]> {
    this.seen.push({ summary: request.summary, answers: request.answers });
    return this.reply(this.assertions);
  }

  async suggestBuzzwords(_request: { title: string }): Promise<string[]> {
    return this.reply(this.buzzwords);
  }
}

export const unusable = (): UnusableReplyError =>
  new UnusableReplyError('model', 'scripted unusable reply');

export class ScriptedElaborationPartner implements ElaborationPartner {
  readonly questionRequests: ElaborationRequest[] = [];
  readonly followUpRequests: FollowUpRequest[] = [];
  readonly questionReplies: (ElaborationQuestions | Error)[] = [];
  readonly followUps: (FollowUp | null)[] = [];

  async questions(request: ElaborationRequest): Promise<ElaborationQuestions> {
    this.questionRequests.push(structuredClone(request));
    const next = this.questionReplies.shift();
    if (next === undefined)
      throw new UnusableReplyError('elaboration partner', 'no reply');
    if (next instanceof Error) throw next;
    return next;
  }

  async followUp(request: FollowUpRequest): Promise<FollowUp | null> {
    this.followUpRequests.push(structuredClone(request));
    return this.followUps.shift() ?? null;
  }
}

export class ScriptedStructurePartner implements StructurePartner {
  readonly requests: StructureQuestionRequest[] = [];
  readonly replies: (string[] | Error)[] = [];

  async questions(request: StructureQuestionRequest): Promise<string[]> {
    this.requests.push(structuredClone(request));
    const next = this.replies.shift() ?? [];
    if (next instanceof Error) throw next;
    return next;
  }
}

export class ScriptedTeachPartner implements TeachPartner {
  readonly requests: MisconceptionRequest[] = [];
  readonly replies: (Misconception | Error)[] = [];

  async misconception(request: MisconceptionRequest): Promise<Misconception> {
    this.requests.push(structuredClone(request));
    const next = this.replies.shift();
    if (next === undefined)
      throw new UnusableReplyError('teach partner', 'no reply');
    if (next instanceof Error) throw next;
    return next;
  }
}

export class ScriptedDecisionModel implements DecisionModel {
  readonly requests: DecisionRankRequest[] = [];
  readonly replies: (DecisionRankReply | Error)[] = [];

  constructor(
    readonly endpoint = 'http://127.0.0.1:8080',
    readonly provider = 'basal',
  ) {}

  async rank(request: DecisionRankRequest): Promise<DecisionRankReply> {
    this.requests.push(structuredClone(request));
    const next = this.replies.shift();
    if (next === undefined)
      throw new UnusableReplyError(this.provider, 'no reply');
    if (next instanceof Error) throw next;
    return next;
  }
}
