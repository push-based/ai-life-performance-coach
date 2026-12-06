import { DecisionError, DecisionPrivacyError } from '../shared/errors.js';

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);
export const DEFAULT_VAULT_CONTEXT_MAX_CHARS = 4_000;

export interface DecisionCandidate {
  id: string;
  label: string;
  details?: string;
}

export interface RankedCandidate {
  id: string;
  label: string;
  rank: number;
  score: number;
  rationale: string;
}

export interface RawRankedItem {
  id: string;
  score: number;
  rationale: string;
}

export interface DecisionVaultContext {
  today: string;
  activeProjects: string[];
  areas: string[];
  dueForReview: { title: string; mastery: string; nextReview: string }[];
  readingProgress: {
    title: string;
    stage: string;
    inProgressChapters: string[];
  }[];
}

export type DecisionEndpointLocality = 'loopback' | 'remote';

export interface VaultContextPolicy {
  locality: DecisionEndpointLocality;
  includeVaultContext: boolean;
}

export function classifyDecisionEndpoint(
  endpoint: string,
): DecisionEndpointLocality {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    throw new DecisionError(`Invalid decision-model endpoint: ${endpoint}`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new DecisionError(
      `Decision-model endpoint must use http or https, got ${endpoint}`,
    );
  }
  if (!url.hostname) {
    throw new DecisionError(`Invalid decision-model endpoint: ${endpoint}`);
  }
  return LOOPBACK_HOSTS.has(url.hostname.toLowerCase()) ? 'loopback' : 'remote';
}

export function isLoopbackEndpoint(endpoint: string): boolean {
  return classifyDecisionEndpoint(endpoint) === 'loopback';
}

export function resolveVaultContextPolicy(
  endpoint: string,
  requested?: boolean,
): VaultContextPolicy {
  const locality = classifyDecisionEndpoint(endpoint);
  if (locality === 'loopback') {
    return {
      locality,
      includeVaultContext: requested ?? true,
    };
  }
  if (requested === true) {
    throw new DecisionPrivacyError(
      `Private vault context cannot be sent to a remote decision-model endpoint (${endpoint}). Use a loopback endpoint or omit vault context.`,
    );
  }
  return {
    locality,
    includeVaultContext: false,
  };
}

export function candidatesFromLabels(
  labels: readonly string[],
): DecisionCandidate[] {
  return labels.map((label, index) => ({
    id: `c${index + 1}`,
    label,
  }));
}

export function validateCandidates(
  raw: readonly DecisionCandidate[],
): DecisionCandidate[] {
  if (raw.length < 2) {
    throw new DecisionError(
      'Decision ranking requires at least two candidate options.',
    );
  }
  const seen = new Set<string>();
  const normalized: DecisionCandidate[] = [];
  for (const item of raw) {
    const id = item.id.trim();
    const label = item.label.trim();
    const details = item.details?.trim();
    if (!id) {
      throw new DecisionError('Every candidate must have a non-empty id.');
    }
    if (seen.has(id)) {
      throw new DecisionError(`Duplicate candidate id: ${id}`);
    }
    if (!label) {
      throw new DecisionError(`Candidate ${id} must have a non-empty label.`);
    }
    seen.add(id);
    normalized.push(details ? { id, label, details } : { id, label });
  }
  return normalized;
}

export function validateRankedCandidates(
  candidates: readonly DecisionCandidate[],
  rawRanked: readonly RawRankedItem[],
): RankedCandidate[] {
  const byId = new Map(candidates.map((c) => [c.id, c]));
  const seen = new Set<string>();
  const items: {
    candidate: DecisionCandidate;
    score: number;
    rationale: string;
  }[] = [];

  for (const entry of rawRanked) {
    const id = entry.id.trim();
    const candidate = byId.get(id);
    if (!candidate) {
      throw new DecisionError(
        `Ranked result contains unknown candidate id: ${id}`,
      );
    }
    if (seen.has(id)) {
      throw new DecisionError(
        `Ranked result contains duplicate candidate id: ${id}`,
      );
    }
    if (!Number.isFinite(entry.score)) {
      throw new DecisionError(`Candidate ${id} has a non-finite score.`);
    }
    const rationale = entry.rationale.trim();
    if (!rationale) {
      throw new DecisionError(`Candidate ${id} is missing a rationale.`);
    }
    seen.add(id);
    items.push({ candidate, score: entry.score, rationale });
  }

  for (const candidate of candidates) {
    if (!seen.has(candidate.id)) {
      throw new DecisionError(
        `Ranked result is missing candidate id: ${candidate.id}`,
      );
    }
  }

  items.sort((a, b) => b.score - a.score);

  return items.map((item, index) => ({
    id: item.candidate.id,
    label: item.candidate.label,
    rank: index + 1,
    score: item.score,
    rationale: item.rationale,
  }));
}

export function formatVaultContextBrief(
  context: DecisionVaultContext,
  maxChars = DEFAULT_VAULT_CONTEXT_MAX_CHARS,
): string {
  if (!Number.isInteger(maxChars) || maxChars < 100) {
    throw new DecisionError(
      `Vault context budget must be an integer >= 100 characters, got ${maxChars}`,
    );
  }
  const sections: string[] = [`Date: ${context.today}`];

  if (context.activeProjects.length > 0) {
    sections.push(
      `Active projects:\n${context.activeProjects.map((p) => `- ${p}`).join('\n')}`,
    );
  }
  if (context.areas.length > 0) {
    sections.push(
      `Areas of responsibility:\n${context.areas.map((a) => `- ${a}`).join('\n')}`,
    );
  }
  if (context.dueForReview.length > 0) {
    sections.push(
      `Due for review:\n${context.dueForReview
        .map(
          (d) => `- ${d.title} (mastery: ${d.mastery}, due: ${d.nextReview})`,
        )
        .join('\n')}`,
    );
  }
  if (context.readingProgress.length > 0) {
    sections.push(
      `Reading progress:\n${context.readingProgress
        .map((b) => {
          const chapters =
            b.inProgressChapters.length > 0
              ? `, in progress: ${b.inProgressChapters.join(', ')}`
              : '';
          return `- ${b.title} (${b.stage}${chapters})`;
        })
        .join('\n')}`,
    );
  }

  const full = sections.join('\n\n');
  if (full.length <= maxChars) return full;
  return `${full.slice(0, maxChars - 1).trimEnd()}…`;
}

export interface DecisionNoteInput {
  title: string;
  date: string;
  provider: string;
  model: string;
  locality: DecisionEndpointLocality;
  usedVaultContext: boolean;
  criteria?: string;
  ranked: readonly RankedCandidate[];
}

function yamlScalar(value: string): string {
  return JSON.stringify(value);
}

export function defaultDecisionTitle(
  criteria: string | undefined,
  date: string,
): string {
  const clean = criteria?.trim().replace(/\s+/g, ' ');
  if (!clean) return `Decision ${date}`;
  const snippet = clean.length > 50 ? clean.slice(0, 50).trimEnd() : clean;
  return `Decision - ${snippet}`;
}

export function formatDecisionNote(input: DecisionNoteInput): string {
  const title = input.title.trim();
  if (!title) {
    throw new DecisionError('Decision note title must be non-empty.');
  }
  if (input.ranked.length === 0) {
    throw new DecisionError(
      'Decision note requires at least one ranked candidate.',
    );
  }

  const lines: string[] = [
    '---',
    'type: decision',
    `date: ${yamlScalar(input.date)}`,
    `provider: ${yamlScalar(input.provider)}`,
    `model: ${yamlScalar(input.model)}`,
    `locality: ${yamlScalar(input.locality)}`,
    `vault_context: ${input.usedVaultContext ? 'true' : 'false'}`,
    '---',
    '',
    `# ${title}`,
    '',
  ];

  const criteria = input.criteria?.trim();
  if (criteria) {
    lines.push(`**Criteria:** ${criteria}`, '');
  }

  lines.push('## Ranked options', '');
  for (const item of input.ranked) {
    lines.push(
      `${item.rank}. **${item.label}** (\`${item.score.toFixed(2)}\`) — ${item.rationale}`,
    );
  }
  lines.push('');

  return lines.join('\n');
}
