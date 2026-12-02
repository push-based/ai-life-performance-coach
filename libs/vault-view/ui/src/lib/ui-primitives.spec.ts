import '@angular/compiler';
import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  provideZonelessChangeDetection,
  reflectComponentType,
  ɵresolveComponentResources,
  type Type,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  BrowserTestingModule,
  platformBrowserTesting,
} from '@angular/platform-browser/testing';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { ButtonComponent } from './button/button.component.js';
import { DetailDrawerComponent } from './detail-drawer/detail-drawer.component.js';
import { EyebrowComponent } from './eyebrow/eyebrow.component.js';
import { GlassCardComponent } from './glass-card/glass-card.component.js';
import { MetricTilesComponent } from './metric-tiles/metric-tiles.component.js';
import { NoteLinksComponent } from './note-links/note-links.component.js';
import { PagerComponent } from './pager/pager.component.js';
import { ResultPanelComponent } from './result-panel/result-panel.component.js';
import { SectionCardComponent } from './section-card/section-card.component.js';
import { SegmentedGroupComponent } from './segmented-group/segmented-group.component.js';
import { ShellHeaderComponent } from './shell-header/shell-header.component.js';
import { StatusPillComponent } from './status-pill/status-pill.component.js';
import { StepperComponent } from './stepper/stepper.component.js';
import { TagComponent } from './tag/tag.component.js';

let initialized = false;

async function initTestEnv(): Promise<void> {
  if (initialized) return;
  initialized = true;
  TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
  await ɵresolveComponentResources((url) =>
    Promise.resolve(url.endsWith('.html') ? '<header></header>' : ''),
  );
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

function createInContext<T>(ctor: Type<T>): T {
  return TestBed.runInInjectionContext(() => new ctor());
}

function getComponentDef(ctor: Type<unknown>): { onPush?: boolean } {
  return (ctor as unknown as { ɵcmp?: { onPush?: boolean } }).ɵcmp ?? {};
}

describe('vault-view UI primitives', () => {
  beforeAll(async () => {
    await initTestEnv();
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: DOCUMENT, useValue: createMinimalDocument() },
      ],
    });
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  const allComponents: [string, Type<unknown>][] = [
    ['vault-button', ButtonComponent],
    ['vault-detail-drawer', DetailDrawerComponent],
    ['vault-eyebrow', EyebrowComponent],
    ['vault-glass-card', GlassCardComponent],
    ['vault-metric-tiles', MetricTilesComponent],
    ['vault-note-links', NoteLinksComponent],
    ['vault-pager', PagerComponent],
    ['vault-result-panel', ResultPanelComponent],
    ['vault-section-card', SectionCardComponent],
    ['vault-segmented-group', SegmentedGroupComponent],
    ['vault-shell-header', ShellHeaderComponent],
    ['vault-status-pill', StatusPillComponent],
    ['vault-stepper', StepperComponent],
    ['vault-tag', TagComponent],
  ];

  it.each(allComponents)(
    '%s is standalone with OnPush change detection',
    (expectedSelector, component) => {
      const mirror = reflectComponentType(component);
      expect(mirror).not.toBeNull();
      expect(mirror?.selector).toBe(expectedSelector);
      expect(mirror?.isStandalone).toBe(true);
      expect(getComponentDef(component).onPush).toBe(true);
      expect(ChangeDetectionStrategy.OnPush).toBe(0);
    },
  );

  it('ButtonComponent emits clicked when enabled and reflects default inputs', () => {
    const cmp = createInContext(ButtonComponent);
    const spy = vi.fn();
    cmp.clicked.subscribe(spy);

    expect(cmp.variant()).toBe('default');
    expect(cmp.size()).toBe('md');
    expect(cmp.type()).toBe('button');
    expect(cmp.disabled()).toBe(false);
    expect(cmp.pressed()).toBeNull();
    expect(cmp.href()).toBeNull();

    const event = {} as MouseEvent;
    cmp.onClick(event);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith(event);
  });

  it('SegmentedGroupComponent emits selected value', () => {
    const cmp = createInContext(SegmentedGroupComponent);
    const spy = vi.fn();
    cmp.valueChange.subscribe(spy);

    expect(cmp.value()).toBeNull();
    cmp.select('draw');
    expect(spy).toHaveBeenCalledWith('draw');
  });

  it('DetailDrawerComponent exposes glass defaults and closable flag', () => {
    const cmp = createInContext(DetailDrawerComponent);
    expect(cmp.surface()).toBe('glass');
    expect(cmp.closable()).toBe(false);
    expect(cmp.ariaLive()).toBe('polite');
    expect(cmp.ariaLabel()).toBe('Details');
  });

  it('PagerComponent has accessible default labels and disabled nav states', () => {
    const cmp = createInContext(PagerComponent);
    expect(cmp.hasPrev()).toBe(false);
    expect(cmp.hasNext()).toBe(false);
    expect(cmp.prevLabel()).toBe('← Prev');
    expect(cmp.nextLabel()).toBe('Next →');
    expect(cmp.ariaLabel()).toBe('Page navigation');
  });

  it('NoteLinksComponent exposes Obsidian and Graph link defaults and computed signals', () => {
    const cmp = createInContext(NoteLinksComponent);
    expect(typeof cmp.vaultName).toBe('function');
    expect(typeof cmp.notePath).toBe('function');
    expect(typeof cmp.obsidianHref).toBe('function');
    expect(typeof cmp.graphHref).toBe('function');
    expect(cmp.obsidianLabel()).toBe('Open in Obsidian');
    expect(cmp.graphLabel()).toBe('Show in graph');
    expect(cmp.showGraph()).toBe(false);
    expect(cmp.variant()).toBe('link');
  });

  it('TagComponent and ResultPanelComponent expose expected default tones', () => {
    const tag = createInContext(TagComponent);
    expect(tag.tone()).toBe('default');
    expect(tag.label()).toBe('');

    const panel = createInContext(ResultPanelComponent);
    expect(panel.tone()).toBe('default');
    expect(panel.role()).toBe('status');
  });

  it('StepperComponent and MetricTilesComponent expose expected inputs and defaults', () => {
    const stepper = createInContext(StepperComponent);
    expect(typeof stepper.steps).toBe('function');
    expect(stepper.ariaLabel()).toBe('Progress steps');

    const tiles = createInContext(MetricTilesComponent);
    expect(typeof tiles.tiles).toBe('function');
  });

  it('EyebrowComponent, StatusPillComponent, GlassCardComponent, SectionCardComponent, and ShellHeaderComponent expose defaults', () => {
    const eyebrow = createInContext(EyebrowComponent);
    expect(eyebrow.color()).toBe('var(--accent)');

    const pill = createInContext(StatusPillComponent);
    expect(pill.color()).toBe('var(--accent)');

    const card = createInContext(GlassCardComponent);
    expect(card.heading()).toBe('');

    const section = createInContext(SectionCardComponent);
    expect(section.heading()).toBe('');

    const header = createInContext(ShellHeaderComponent);
    expect(header.title()).toBe('Vault');
    expect(header.subtitle()).toBe('Second brain');
    expect(header.theme()).toBe('dark');
    expect(header.present()).toBe(false);
    expect(header.navItems()).toHaveLength(3);
  });
});
