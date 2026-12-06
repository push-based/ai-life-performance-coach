import { DecisionError, DecisionPrivacyError } from '../shared/errors.js';
import {
  candidatesFromLabels,
  classifyDecisionEndpoint,
  formatVaultContextBrief,
  isLoopbackEndpoint,
  resolveVaultContextPolicy,
  validateCandidates,
  validateRankedCandidates,
} from './decision-ranking.js';

describe('decision-ranking domain rules', () => {
  describe('classifyDecisionEndpoint & isLoopbackEndpoint', () => {
    it('classifies localhost, 127.0.0.1, and ::1 as loopback', () => {
      expect(classifyDecisionEndpoint('http://127.0.0.1:8080')).toBe(
        'loopback',
      );
      expect(classifyDecisionEndpoint('http://localhost:8080/v1')).toBe(
        'loopback',
      );
      expect(classifyDecisionEndpoint('https://[::1]:8443')).toBe('loopback');
      expect(isLoopbackEndpoint('http://127.0.0.1:8080')).toBe(true);
    });

    it('classifies non-loopback hosts as remote', () => {
      expect(classifyDecisionEndpoint('https://api.basal.example/v1')).toBe(
        'remote',
      );
      expect(classifyDecisionEndpoint('http://192.168.1.50:8080')).toBe(
        'remote',
      );
      expect(isLoopbackEndpoint('https://api.basal.example/v1')).toBe(false);
    });

    it('rejects malformed URLs and non-http protocols', () => {
      expect(() => classifyDecisionEndpoint('not-a-url')).toThrow(
        DecisionError,
      );
      expect(() => classifyDecisionEndpoint('ftp://127.0.0.1:21')).toThrow(
        DecisionError,
      );
    });
  });

  describe('resolveVaultContextPolicy', () => {
    it('enables vault context by default on loopback and allows opt-out', () => {
      expect(resolveVaultContextPolicy('http://127.0.0.1:8080')).toEqual({
        locality: 'loopback',
        includeVaultContext: true,
      });
      expect(resolveVaultContextPolicy('http://127.0.0.1:8080', true)).toEqual({
        locality: 'loopback',
        includeVaultContext: true,
      });
      expect(resolveVaultContextPolicy('http://127.0.0.1:8080', false)).toEqual(
        {
          locality: 'loopback',
          includeVaultContext: false,
        },
      );
    });

    it('omits vault context on remote endpoints and refuses explicit opt-in', () => {
      expect(resolveVaultContextPolicy('https://api.basal.example')).toEqual({
        locality: 'remote',
        includeVaultContext: false,
      });
      expect(
        resolveVaultContextPolicy('https://api.basal.example', false),
      ).toEqual({
        locality: 'remote',
        includeVaultContext: false,
      });
      expect(() =>
        resolveVaultContextPolicy('https://api.basal.example', true),
      ).toThrow(DecisionPrivacyError);
    });
  });

  describe('validateCandidates', () => {
    it('normalizes trimmed candidates and builds ids from labels', () => {
      const candidates = validateCandidates(
        candidatesFromLabels([
          '  Designing Data-Intensive Applications ',
          'DDIA notes',
        ]),
      );
      expect(candidates).toEqual([
        { id: 'c1', label: 'Designing Data-Intensive Applications' },
        { id: 'c2', label: 'DDIA notes' },
      ]);
    });

    it('rejects fewer than two candidates, empty labels, and duplicate ids', () => {
      expect(() => validateCandidates([])).toThrow(DecisionError);
      expect(() =>
        validateCandidates([{ id: 'c1', label: 'Only one' }]),
      ).toThrow(DecisionError);
      expect(() =>
        validateCandidates([
          { id: 'c1', label: 'First' },
          { id: 'c2', label: '   ' },
        ]),
      ).toThrow(DecisionError);
      expect(() =>
        validateCandidates([
          { id: 'c1', label: 'First' },
          { id: 'c1', label: 'Duplicate' },
        ]),
      ).toThrow(DecisionError);
    });
  });

  describe('validateRankedCandidates', () => {
    const candidates = candidatesFromLabels([
      'Read Designing Data-Intensive Applications',
      'Finish Q4 planning',
    ]);

    it('sorts by score descending and assigns sequential 1-based ranks', () => {
      const ranked = validateRankedCandidates(candidates, [
        {
          id: 'c1',
          score: 0.72,
          rationale: 'Supports long-term architecture skill',
        },
        {
          id: 'c2',
          score: 0.91,
          rationale: 'Unblocks active projects this week',
        },
      ]);
      expect(ranked).toEqual([
        {
          id: 'c2',
          label: 'Finish Q4 planning',
          rank: 1,
          score: 0.91,
          rationale: 'Unblocks active projects this week',
        },
        {
          id: 'c1',
          label: 'Read Designing Data-Intensive Applications',
          rank: 2,
          score: 0.72,
          rationale: 'Supports long-term architecture skill',
        },
      ]);
    });

    it('rejects missing, duplicate, unknown, non-finite, or unmotivated entries', () => {
      expect(() =>
        validateRankedCandidates(candidates, [
          { id: 'c1', score: 0.8, rationale: 'Only one returned' },
        ]),
      ).toThrow(DecisionError);
      expect(() =>
        validateRankedCandidates(candidates, [
          { id: 'c1', score: 0.8, rationale: 'Good' },
          { id: 'c3', score: 0.7, rationale: 'Unknown' },
        ]),
      ).toThrow(DecisionError);
      expect(() =>
        validateRankedCandidates(candidates, [
          { id: 'c1', score: Number.NaN, rationale: 'Bad score' },
          { id: 'c2', score: 0.7, rationale: 'Good' },
        ]),
      ).toThrow(DecisionError);
      expect(() =>
        validateRankedCandidates(candidates, [
          { id: 'c1', score: 0.8, rationale: '   ' },
          { id: 'c2', score: 0.7, rationale: 'Good' },
        ]),
      ).toThrow(DecisionError);
    });
  });

  describe('formatVaultContextBrief', () => {
    it('formats active projects, areas, due reviews, and reading progress within budget', () => {
      const brief = formatVaultContextBrief({
        today: '2026-12-06',
        activeProjects: ['Launch v2', 'Polish conference talk'],
        areas: ['Health', 'Engineering'],
        dueForReview: [
          {
            title: 'Consensus algorithms',
            mastery: 'learning',
            nextReview: '2026-12-05',
          },
        ],
        readingProgress: [
          {
            title: 'System Design Interview',
            stage: 'reading',
            inProgressChapters: ['Chapter 3'],
          },
        ],
      });
      expect(brief).toContain('Date: 2026-12-06');
      expect(brief).toContain('Launch v2');
      expect(brief).toContain('Engineering');
      expect(brief).toContain('Consensus algorithms');
      expect(brief).toContain('System Design Interview');
    });

    it('truncates cleanly when exceeding the character budget', () => {
      const brief = formatVaultContextBrief(
        {
          today: '2026-12-06',
          activeProjects: Array.from(
            { length: 30 },
            (_, i) => `Project number ${i + 1}`,
          ),
          areas: [],
          dueForReview: [],
          readingProgress: [],
        },
        120,
      );
      expect(brief.length).toBeLessThanOrEqual(120);
      expect(brief.endsWith('…')).toBe(true);
    });
  });
});
