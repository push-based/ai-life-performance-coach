import { BasalDecisionModel } from '@askesis/adapter-basal';
import { GeminiJudge } from '@askesis/adapter-gemini';
import {
  FilePendingJudgements,
  SystemClock,
} from '@askesis/adapter-local-state';
import {
  OllamaElaborationPartner,
  OllamaSparringPartner,
  OllamaStructurePartner,
  OllamaStudyPartner,
  OllamaStyleClassifier,
  OllamaSynthesisPartner,
  OllamaTeachPartner,
} from '@askesis/adapter-ollama';
import {
  McpVault,
  type PresentationSlidesExport,
} from '@askesis/adapter-vault-mcp';
import {
  Climbing,
  Deciding,
  Elaborating,
  Filing,
  Generating,
  Grouping,
  Ingesting,
  Judging,
  Review,
  Sparring,
  Studying,
  Synthesizing,
  Teaching,
  type AgentToolbox,
  type Clock,
  type DecisionModel,
  type ElaborationPartner,
  type Judge,
  type PlanningToolbox,
  type SparringPartner,
  type StructurePartner,
  type StudyPartner,
  type StyleClassifier,
  type SynthesisPartner,
  type TeachPartner,
  type ToolModel,
} from '@askesis/application';
import { basalOptions, ollamaOptions, type CoachConfig } from './config.js';

export interface Coach {
  clock: Clock;
  review: Review;
  filing: Filing;
  sparring(): Sparring;
  judging(): Judging;
  studying(): Studying;
  synthesizing(): Synthesizing;
  climbing(): Climbing;
  generating(): Generating;
  elaborating(): Elaborating;
  grouping(): Grouping;
  ingesting(): Ingesting;
  teaching(): Teaching;
  deciding(): Deciding;
  close(): Promise<void>;
}

export interface AdapterOverrides {
  partner?: (config: CoachConfig) => SparringPartner;
  judge?: (config: CoachConfig) => Judge;
  studyPartner?: (config: CoachConfig) => StudyPartner;
  classifier?: (config: CoachConfig) => StyleClassifier;
  synthesisPartner?: (config: CoachConfig) => SynthesisPartner;
  elaborationPartner?: (config: CoachConfig) => ElaborationPartner;
  structurePartner?: (config: CoachConfig) => StructurePartner;
  teachPartner?: (config: CoachConfig) => TeachPartner;
  decisionModel?: (config: CoachConfig) => DecisionModel;
  planningModel?: (config: CoachConfig) => ToolModel;
  planningToolbox?: (config: CoachConfig) => Promise<PlanningToolbox>;
  organizeModel?: (config: CoachConfig) => ToolModel;
  organizeToolbox?: (config: CoachConfig) => Promise<AgentToolbox>;
  sourceModel?: (config: CoachConfig) => ToolModel;
  sourceToolbox?: (config: CoachConfig) => Promise<AgentToolbox>;
  progressModel?: (config: CoachConfig) => ToolModel;
  progressToolbox?: (config: CoachConfig) => Promise<AgentToolbox>;
  learnModel?: (config: CoachConfig) => ToolModel;
  learnToolbox?: (config: CoachConfig) => Promise<AgentToolbox>;
  examModel?: (config: CoachConfig) => ToolModel;
  examToolbox?: (config: CoachConfig) => Promise<AgentToolbox>;
  teachModel?: (config: CoachConfig) => ToolModel;
  teachToolbox?: (config: CoachConfig) => Promise<AgentToolbox>;
  writingModel?: (config: CoachConfig) => ToolModel;
  writingToolbox?: (config: CoachConfig) => Promise<AgentToolbox>;
  slidesExporter?: (
    config: CoachConfig,
    presentation: string,
  ) => Promise<PresentationSlidesExport>;
}

export async function composeCoach(
  config: CoachConfig,
  today: string | undefined,
  overrides: AdapterOverrides = {},
): Promise<Coach> {
  const vault = await McpVault.connect({
    serverBin: config.docsMcpBin,
    vault: config.vault,
  });
  const pending = new FilePendingJudgements(config.stateDir);
  const clock = new SystemClock(today);
  const ollama = () => ollamaOptions(config);

  const adapter = <T>(
    override: ((c: CoachConfig) => T) | undefined,
    fallback: () => T,
  ): T => (override ? override(config) : fallback());

  const classifier = () =>
    adapter(overrides.classifier, () => new OllamaStyleClassifier(ollama()));

  const partner = () =>
    adapter(
      overrides.partner,
      () => new OllamaSparringPartner(ollama(), config.ollama.checkModel),
    );

  return {
    clock,
    review: new Review(vault, pending),
    filing: new Filing(vault),
    sparring: () =>
      new Sparring({
        notes: vault,
        sessions: vault,
        pending,
        partner: partner(),
        classifier: classifier(),
        rules: config.sparring,
        ladder: config.ladder,
      }),
    studying: () =>
      new Studying({
        notes: vault,
        partner: adapter(
          overrides.studyPartner,
          () => new OllamaStudyPartner(ollama()),
        ),
        classifier: classifier(),
        rules: config.sparring,
      }),
    synthesizing: () =>
      new Synthesizing({
        notes: vault,
        library: vault,
        partner: adapter(
          overrides.synthesisPartner,
          () => new OllamaSynthesisPartner(ollama()),
        ),
        rules: config.sparring,
      }),
    judging: () =>
      new Judging({
        notes: vault,
        sessions: vault,
        pending,
        judge: adapter(
          overrides.judge,
          () =>
            new GeminiJudge({
              model: config.judge.model,
              fallbackModel: config.judge.fallbackModel,
              thinkingLevel: config.judge.thinkingLevel,
            }),
        ),
        ladder: config.ladder,
        includeAssertions: config.judge.includeAssertions,
      }),
    climbing: () => new Climbing(vault, pending),
    teaching: () =>
      new Teaching({
        notes: vault,
        sessions: vault,
        library: vault,
        teacher: adapter(
          overrides.teachPartner,
          () => new OllamaTeachPartner(ollama()),
        ),
        checker: partner(),
        rules: config.sparring,
        ladder: config.ladder,
        clock,
      }),
    ingesting: () => new Ingesting({ library: vault }),
    grouping: () =>
      new Grouping({
        notes: vault,
        library: vault,
        partner: adapter(
          overrides.structurePartner,
          () => new OllamaStructurePartner(ollama()),
        ),
        rules: config.sparring,
      }),
    elaborating: () =>
      new Elaborating({
        notes: vault,
        sessions: vault,
        partner: adapter(
          overrides.elaborationPartner,
          () => new OllamaElaborationPartner(ollama()),
        ),
        classifier: classifier(),
        rules: config.sparring,
        clock,
      }),
    generating: () =>
      new Generating({
        notes: vault,
        sessions: vault,
        partner: partner(),
        rules: config.sparring,
        ladder: config.ladder,
        clock,
      }),
    deciding: () =>
      new Deciding({
        model: adapter(
          overrides.decisionModel,
          () => new BasalDecisionModel(basalOptions(config)),
        ),
        notes: vault,
        library: vault,
        filing: vault,
        clock,
        language: config.sparring.language,
      }),
    close: () => vault.close(),
  };
}
