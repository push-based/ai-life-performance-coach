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
import { ButtonAtomComponent } from './atoms/button/button.component.js';
import { EyebrowAtomComponent } from './atoms/eyebrow/eyebrow.component.js';
import { GlassCardAtomComponent } from './atoms/glass-card/glass-card.component.js';
import { ResultPanelAtomComponent } from './atoms/result-panel/result-panel.component.js';
import { SectionCardAtomComponent } from './atoms/section-card/section-card.component.js';
import { StatusPillAtomComponent } from './atoms/status-pill/status-pill.component.js';
import { TagAtomComponent } from './atoms/tag/tag.component.js';
import { DetailDrawerMoleculeComponent } from './molecules/detail-drawer/detail-drawer.component.js';
import { EntityListMoleculeComponent } from './molecules/entity-list/entity-list.component.js';
import { GraphLegendMoleculeComponent } from './molecules/graph-legend/graph-legend.component.js';
import { MetricTilesMoleculeComponent } from './molecules/metric-tiles/metric-tiles.component.js';
import {
  NoteLinksMoleculeComponent,
  OBSIDIAN_OPENER,
  type ObsidianOpener,
} from './molecules/note-links/note-links.component.js';
import { PagerMoleculeComponent } from './molecules/pager/pager.component.js';
import { ProgressGridMoleculeComponent } from './molecules/progress-grid/progress-grid.component.js';
import { SegmentedGroupMoleculeComponent } from './molecules/segmented-group/segmented-group.component.js';
import { StepperMoleculeComponent } from './molecules/stepper/stepper.component.js';
import { HeaderShellComponent } from './shell/header/header.component.js';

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

describe('vault-view UI atoms, molecules, and shell', () => {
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
    ['vault-button', ButtonAtomComponent],
    ['vault-eyebrow', EyebrowAtomComponent],
    ['vault-glass-card', GlassCardAtomComponent],
    ['vault-result-panel', ResultPanelAtomComponent],
    ['vault-section-card', SectionCardAtomComponent],
    ['vault-status-pill', StatusPillAtomComponent],
    ['vault-tag', TagAtomComponent],
    ['vault-detail-drawer', DetailDrawerMoleculeComponent],
    ['vault-entity-list', EntityListMoleculeComponent],
    ['vault-graph-legend', GraphLegendMoleculeComponent],
    ['vault-metric-tiles', MetricTilesMoleculeComponent],
    ['vault-note-links', NoteLinksMoleculeComponent],
    ['vault-pager', PagerMoleculeComponent],
    ['vault-progress-grid', ProgressGridMoleculeComponent],
    ['vault-segmented-group', SegmentedGroupMoleculeComponent],
    ['vault-stepper', StepperMoleculeComponent],
    ['vault-shell-header', HeaderShellComponent],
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

  it('ButtonAtomComponent emits clicked when enabled and reflects default inputs', () => {
    const cmp = createInContext(ButtonAtomComponent);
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

  it('SegmentedGroupMoleculeComponent emits selected value', () => {
    const cmp = createInContext(SegmentedGroupMoleculeComponent);
    const spy = vi.fn();
    cmp.valueChange.subscribe(spy);

    expect(cmp.value()).toBeNull();
    cmp.select('draw');
    expect(spy).toHaveBeenCalledWith('draw');
  });

  it('DetailDrawerMoleculeComponent exposes glass defaults and closable flag', () => {
    const cmp = createInContext(DetailDrawerMoleculeComponent);
    expect(cmp.surface()).toBe('glass');
    expect(cmp.closable()).toBe(false);
    expect(cmp.ariaLive()).toBe('polite');
    expect(cmp.ariaLabel()).toBe('Details');
  });

  it('PagerMoleculeComponent has accessible default labels and disabled nav states', () => {
    const cmp = createInContext(PagerMoleculeComponent);
    expect(cmp.hasPrev()).toBe(false);
    expect(cmp.hasNext()).toBe(false);
    expect(cmp.prevLabel()).toBe('← Prev');
    expect(cmp.nextLabel()).toBe('Next →');
    expect(cmp.ariaLabel()).toBe('Page navigation');
  });

  it('GraphLegendMoleculeComponent starts collapsed and toggles open state', () => {
    const cmp = createInContext(GraphLegendMoleculeComponent);
    expect(cmp.ariaLabel()).toBe('Graph entity legend');
    expect(cmp.open()).toBe(false);
    cmp.toggle();
    expect(cmp.open()).toBe(true);
    cmp.toggle();
    expect(cmp.open()).toBe(false);
  });

  it('ButtonAtomComponent declares a single ng-content slot so link-mode projects content', () => {
    const mirror = reflectComponentType(ButtonAtomComponent);
    expect(mirror?.ngContentSelectors).toEqual(['*']);
  });

  it('NoteLinksMoleculeComponent exposes Obsidian and Graph link defaults and computed signals', () => {
    const cmp = createInContext(NoteLinksMoleculeComponent);
    expect(typeof cmp.vaultName).toBe('function');
    expect(typeof cmp.notePath).toBe('function');
    expect(typeof cmp.obsidianHref).toBe('function');
    expect(typeof cmp.graphHref).toBe('function');
    expect(cmp.obsidianLabel()).toBe('Open in Obsidian');
    expect(cmp.graphLabel()).toBe('Show in graph');
    expect(cmp.showGraph()).toBe(false);
    expect(cmp.variant()).toBe('link');
    expect(cmp.openError()).toBeNull();
  });

  it('NoteLinksMoleculeComponent intercepts plain clicks when OBSIDIAN_OPENER is provided and surfaces errors', async () => {
    const opener = vi
      .fn<ObsidianOpener>()
      .mockResolvedValueOnce({ ok: true })
      .mockResolvedValueOnce({
        ok: false,
        error: 'No obsidian:// handler registered.',
      });

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: DOCUMENT, useValue: createMinimalDocument() },
        { provide: OBSIDIAN_OPENER, useValue: opener },
      ],
    });

    const cmp = createInContext(NoteLinksMoleculeComponent);
    Object.defineProperty(cmp, 'vaultName', { value: () => 'Obsidian Vault' });
    Object.defineProperty(cmp, 'notePath', {
      value: () => '3.Resources/Book/Chapter 1#Page 5',
    });

    const modPrevent = vi.fn();
    await cmp.onObsidianClick({
      button: 0,
      metaKey: true,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      defaultPrevented: false,
      preventDefault: modPrevent,
    } as unknown as MouseEvent);
    expect(modPrevent).not.toHaveBeenCalled();
    expect(opener).not.toHaveBeenCalled();

    const preventDefault = vi.fn();
    await cmp.onObsidianClick({
      button: 0,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      defaultPrevented: false,
      preventDefault,
    } as unknown as MouseEvent);
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(opener).toHaveBeenCalledWith(
      '3.Resources/Book/Chapter 1#Page 5',
      'obsidian://open?vault=Obsidian%20Vault&file=3.Resources%2FBook%2FChapter%201%23Page%205',
    );
    expect(cmp.openError()).toBeNull();

    await cmp.onObsidianClick({
      button: 0,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      defaultPrevented: false,
      preventDefault: vi.fn(),
    } as unknown as MouseEvent);
    expect(cmp.openError()).toBe('No obsidian:// handler registered.');
  });

  it('TagAtomComponent and ResultPanelAtomComponent expose expected default tones', () => {
    const tag = createInContext(TagAtomComponent);
    expect(tag.tone()).toBe('default');
    expect(tag.label()).toBe('');

    const panel = createInContext(ResultPanelAtomComponent);
    expect(panel.tone()).toBe('default');
    expect(panel.role()).toBe('status');
  });

  it('StepperMoleculeComponent and MetricTilesMoleculeComponent expose expected inputs and defaults', () => {
    const stepper = createInContext(StepperMoleculeComponent);
    expect(typeof stepper.steps).toBe('function');
    expect(stepper.ariaLabel()).toBe('Progress steps');

    const tiles = createInContext(MetricTilesMoleculeComponent);
    expect(typeof tiles.tiles).toBe('function');
  });

  it('EyebrowAtomComponent, StatusPillAtomComponent, GlassCardAtomComponent, SectionCardAtomComponent, and HeaderShellComponent expose defaults', () => {
    const eyebrow = createInContext(EyebrowAtomComponent);
    expect(eyebrow.color()).toBe('var(--accent)');

    const pill = createInContext(StatusPillAtomComponent);
    expect(pill.color()).toBe('var(--accent)');

    const card = createInContext(GlassCardAtomComponent);
    expect(card.heading()).toBe('');

    const section = createInContext(SectionCardAtomComponent);
    expect(section.heading()).toBe('');

    const header = createInContext(HeaderShellComponent);
    expect(header.title()).toBe('Vault');
    expect(header.subtitle()).toBe('Second brain');
    expect(header.theme()).toBe('dark');
    expect(header.present()).toBe(false);
    expect(header.navItems()).toHaveLength(3);
  });

  it('EntityListMoleculeComponent caps visible items until expanded and exposes defaults', () => {
    const list = createInContext(EntityListMoleculeComponent);
    const items = Array.from({ length: 15 }, (_, i) => ({
      id: `item-${i}`,
      title: `Item ${i}`,
      color: 'var(--accent)',
    }));
    Object.defineProperty(list, 'items', { value: () => items });
    Object.defineProperty(list, 'limit', { value: () => 12 });

    expect(list.compact()).toBe(false);
    expect(list.emptyText()).toBeNull();
    expect(list.hasMore()).toBe(true);
    expect(list.visibleItems()).toHaveLength(12);

    list.toggleExpanded();
    expect(list.visibleItems()).toHaveLength(15);
  });

  it('ProgressGridMoleculeComponent exposes accessible defaults and emits cell ids', () => {
    const grid = createInContext(ProgressGridMoleculeComponent);
    const spy = vi.fn();
    grid.selectCell.subscribe(spy);

    expect(grid.ariaLabel()).toBe('Progress grid');
    expect(grid.size()).toBe('md');
    grid.selectCell.emit('chapter-1');
    expect(spy).toHaveBeenCalledWith('chapter-1');
  });
});
