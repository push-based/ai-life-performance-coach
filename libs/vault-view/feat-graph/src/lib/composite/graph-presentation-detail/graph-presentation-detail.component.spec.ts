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
import { GraphPresentationDetailCompositeComponent } from './graph-presentation-detail.component.js';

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
    id: '2.Areas/Public Speaking/Talk/index.md',
    title: 'Talk',
    label: 'Talk',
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

describe('GraphPresentationDetailCompositeComponent', () => {
  beforeAll(() => initTestEnv());
  afterEach(() => TestBed.resetTestingModule());

  it('computes progress, groups slides by phase, and deduplicates linked notes', () => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: DOCUMENT, useValue: createMinimalDocument() },
      ],
    });

    const pres = makeNode({
      expression: true,
      expressionKind: 'presentation',
      expressionStatus: 'draft',
    });
    const slide1 = makeNode({
      id: '2.Areas/Public Speaking/Talk/01-hook.md',
      title: 'Hook',
      slide: true,
      presentation: pres.id,
      slideOrder: 1,
      slidePhase: 'Problem',
      slideStatus: 'ready',
      hasPersonalNote: true,
    });
    const slide2 = makeNode({
      id: '2.Areas/Public Speaking/Talk/02-demo.md',
      title: 'Demo',
      slide: true,
      presentation: pres.id,
      slideOrder: 2,
      slidePhase: 'Solution',
      slideStatus: 'idea',
      hasPersonalNote: false,
    });
    const project = makeNode({
      id: '1.Projects/Conf/Conf.md',
      title: 'Conf',
      bucket: 'projects',
      project: true,
    });

    const cmp = TestBed.runInInjectionContext(
      () => new GraphPresentationDetailCompositeComponent(),
    );
    Object.assign(cmp, {
      node: signal(pres),
      vaultName: signal('LifeVault'),
      slides: signal([slide1, slide2]),
      expanded: signal(false),
      neighbors: signal([slide1, slide2, project]),
      sourceConcepts: signal([]),
      sourceRawNotes: signal([]),
    });

    expect(cmp.progressPct()).toBe(50);
    expect(cmp.readyCount()).toBe(1);
    expect(cmp.promptedCount()).toBe(0);
    expect(cmp.ideaCount()).toBe(1);
    expect(cmp.progressAriaLabel()).toBe('1 of 2 slides prompted or ready');
    expect(cmp.phaseGroups().map((g) => g.phase)).toEqual([
      'Problem',
      'Solution',
    ]);
    expect(cmp.linkedItems().map((i) => i.id)).toEqual([project.id]);
    expect(cmp.slideOrderLabel(slide1, 0)).toBe('01');
    expect(cmp.slideStatusLabel(slide1)).toBe('Ready');
    expect(cmp.slideStatusLabel(slide2)).toBe('Idea');
  });
});
