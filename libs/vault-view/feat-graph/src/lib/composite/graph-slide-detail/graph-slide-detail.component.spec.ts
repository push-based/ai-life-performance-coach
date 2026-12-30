import '@angular/compiler';
import { DOCUMENT } from '@angular/common';
import {
  provideZonelessChangeDetection,
  signal,
  ɵresolveComponentResources,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  BrowserTestingModule,
  platformBrowserTesting,
} from '@angular/platform-browser/testing';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { GraphNodeDto } from '@askesis/vault-view-data-access';
import { GraphSlideDetailCompositeComponent } from './graph-slide-detail.component.js';

let initialized = false;

async function initTestEnv(): Promise<void> {
  if (initialized) return;
  initialized = true;
  TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
  await ɵresolveComponentResources(() => Promise.resolve(''));
}

function createMinimalDocument(): unknown {
  return {
    documentElement: { dataset: {} as Record<string, string> },
    head: { appendChild: () => null, querySelectorAll: () => [] },
    querySelector: () => null,
    querySelectorAll: () => [],
    body: {
      querySelector: () => null,
      classList: { toggle: () => false },
    },
  };
}

function makeNode(overrides: Partial<GraphNodeDto>): GraphNodeDto {
  return {
    id: '2.Areas/Public Speaking/Talk/01-hook.md',
    title: 'Hook',
    label: 'Hook',
    bucket: 'areas',
    container: 'Public Speaking',
    project: false,
    workstream: false,
    workstreamStatus: null,
    habitCount: 0,
    plan: false,
    planLevel: null,
    raw: false,
    rawRole: null,
    concept: false,
    book: null,
    course: null,
    chapterCount: null,
    lessonCount: null,
    stage: null,
    readOn: null,
    chaptersComplete: null,
    lessonsComplete: null,
    notesFrom: null,
    conceptsFrom: null,
    distill: null,
    mastery: 'unsparred',
    nextReview: null,
    ...overrides,
  };
}

describe('GraphSlideDetailCompositeComponent', () => {
  beforeAll(() => initTestEnv());
  afterEach(() => TestBed.resetTestingModule());

  it('computes slide order/phase, status, personal-note badge, and linked concept items', () => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: DOCUMENT, useValue: createMinimalDocument() },
      ],
    });

    const pres = makeNode({
      id: '2.Areas/Public Speaking/Talk/index.md',
      title: 'Stop Chatting',
      expression: true,
      expressionKind: 'presentation',
    });
    const concept = makeNode({
      id: '3.Resources/Concepts/Spacing.md',
      title: 'Spacing',
      concept: true,
      mastery: 'tier1_passed',
    });
    const slide = makeNode({
      slide: true,
      presentation: pres.id,
      slideOrder: 2,
      slidePhase: 'Problem',
      slideStatus: 'prompted',
      hasPersonalNote: true,
    });

    const cmp = TestBed.runInInjectionContext(
      () => new GraphSlideDetailCompositeComponent(),
    );
    Object.assign(cmp, {
      node: signal(slide),
      parentPresentation: signal(pres),
      vaultName: signal('LifeVault'),
      concepts: signal([concept]),
      prevSlideId: signal('prev.md'),
      nextSlideId: signal('next.md'),
    });

    expect(cmp.orderPhaseLabel()).toBe('#02 · Problem');
    expect(cmp.statusLabel()).toBe('Prompted');
    expect(cmp.statusColor()).toBe('var(--bold)');
    expect(cmp.personalNoteLabel()).toBe('Personal note ✓');
    expect(cmp.personalNoteColor()).toBe('var(--complete)');
    expect(cmp.conceptItems()).toHaveLength(1);
    expect(cmp.conceptItems()[0]).toMatchObject({
      id: concept.id,
      shape: 'diamond',
    });
  });
});
