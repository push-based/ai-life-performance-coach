import {
  Component,
  type ElementRef,
  inject,
  output,
  viewChild,
} from '@angular/core';
import { GraphStore } from '@ai-coach/vault-view-data-access';
import {
  bucketOfNode,
  GRAPH_BUCKETS,
  GRAPH_KINDS,
  GRAPH_MASTERY,
  GRAPH_MASTERY_RING,
  GRAPH_PLAN_LEVELS,
  GRAPH_WORKSTREAM_STATES,
  kindOfNode,
  type GraphBucketKey,
  type GraphKindKey,
  type GraphMasteryKey,
  type GraphWorkstreamStateKey,
} from '@ai-coach/vault-view-util';

@Component({
  selector: 'vault-graph-filters',
  template: `
    <aside class="glass vault-filters" aria-label="Filters">
      <label class="search">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          #searchInput
          type="search"
          placeholder="Search notes"
          autocomplete="off"
          spellcheck="false"
          [value]="_store.query()"
          (input)="_store.setQuery($any($event.target).value)"
          (keydown.enter)="submitSearch()"
          (keydown.escape)="clearSearch(searchInput)"
        />
        <kbd>/</kbd>
      </label>

      <div class="section-title">PARA</div>
      <div class="chips">
        @for (item of buckets; track item[0]) {
          <button
            type="button"
            class="chip"
            [class.off]="_store.hiddenBuckets().has(item[0])"
            (click)="_store.toggleBucket(item[0])"
          >
            <i
              class="mark"
              [class.hex]="item[0] === 'plans'"
              [style.background]="'var(--' + item[0] + ')'"
            ></i>
            <span class="name">{{ item[1] }}</span>
            <span class="count">{{ bucketCount(item[0]) }}</span>
          </button>
        }
      </div>

      <div class="section-title">Kinds</div>
      <div class="chips">
        @for (item of kinds; track item[0]) {
          <button
            type="button"
            class="chip"
            [class.off]="_store.hiddenKinds().has(item[0])"
            (click)="_store.toggleKind(item[0])"
          >
            <i class="mark dot-muted" [class]="item[2]"></i>
            <span class="name">{{ item[1] }}</span>
            <span class="count">{{ kindCount(item[0]) }}</span>
          </button>
        }
      </div>

      <div class="section-title">Plan levels</div>
      <div class="chips">
        @for (item of planLevels; track item[0]) {
          <button
            type="button"
            class="chip"
            [class.off]="_store.hiddenPlanLevels().has(item[0])"
            (click)="_store.togglePlanLevel(item[0])"
          >
            <i
              class="mark hex"
              [style.background]="'var(--plan-' + item[0] + ')'"
            ></i>
            <span class="name">{{ item[1] }}</span>
            <span class="count">{{ planLevelCount(item[0]) }}</span>
          </button>
        }
      </div>

      <div class="section-title">Workstream states</div>
      <div class="chips">
        @for (item of workstreamStates; track item[0]) {
          <button
            type="button"
            class="chip"
            [class.off]="_store.hiddenWorkstreamStates().has(item[0])"
            (click)="_store.toggleWorkstreamState(item[0])"
          >
            <i
              class="mark"
              [class.ws-draft]="item[0] === 'draft'"
              [class.ws-ready]="item[0] === 'ready'"
              [class.ws-finished]="item[0] === 'finished'"
              [class.ws-migrated]="item[0] === 'migrated'"
              [style.background]="
                item[0] === 'draft' || item[0] === 'ready'
                  ? 'transparent'
                  : 'var(--ws-' + item[0] + ')'
              "
              [style.border-color]="'var(--ws-' + item[0] + ')'"
              [style.color]="'var(--ws-' + item[0] + ')'"
            ></i>
            <span class="name">{{ item[1] }}</span>
            <span class="count">{{ workstreamStateCount(item[0]) }}</span>
          </button>
        }
      </div>

      <div class="section-title">Sparring mastery</div>
      <div class="chips">
        @for (item of masteryLevels; track item[0]) {
          <button
            type="button"
            class="chip"
            [class.off]="_store.hiddenMastery().has(item[0])"
            (click)="_store.toggleMastery(item[0])"
          >
            <i
              class="mark ring"
              [style.border-color]="masteryColor(item[0])"
              [style.border-style]="
                item[0] === 'attempted' ? 'dashed' : 'solid'
              "
            ></i>
            <span class="name">{{ item[1] }}</span>
            <span class="count">{{ masteryCount(item[0]) }}</span>
          </button>
        }
      </div>
    </aside>
  `,
  styleUrl: './graph-filters.component.css',
})
export class GraphFiltersComponent {
  public readonly _store = inject(GraphStore);
  public readonly searchSubmit = output<void>();
  private readonly searchRef =
    viewChild<ElementRef<HTMLInputElement>>('searchInput');

  public readonly buckets = GRAPH_BUCKETS;
  public readonly kinds = GRAPH_KINDS;
  public readonly planLevels = GRAPH_PLAN_LEVELS;
  public readonly workstreamStates = GRAPH_WORKSTREAM_STATES;
  public readonly masteryLevels = GRAPH_MASTERY;

  public focusSearch(): void {
    this.searchRef()?.nativeElement.focus();
  }

  public submitSearch(): void {
    this.searchSubmit.emit();
  }

  public clearSearch(inputEl: HTMLInputElement): void {
    this._store.setQuery('');
    inputEl.blur();
  }

  public bucketCount(key: GraphBucketKey): number {
    return this._store.nodes().filter((n) => bucketOfNode(n) === key).length;
  }

  public kindCount(key: GraphKindKey): number {
    return this._store.nodes().filter((n) => kindOfNode(n) === key).length;
  }

  public planLevelCount(key: string): number {
    return this._store.nodes().filter((n) => n.planLevel === key).length;
  }

  public workstreamStateCount(key: GraphWorkstreamStateKey): number {
    return this._store
      .nodes()
      .filter(
        (n) =>
          n.workstream && n.bucket === 'projects' && n.workstreamStatus === key,
      ).length;
  }

  public masteryCount(key: GraphMasteryKey): number {
    return this._store.nodes().filter((n) => !n.raw && n.mastery === key)
      .length;
  }

  public masteryColor(key: GraphMasteryKey): string {
    return GRAPH_MASTERY_RING[key] ?? 'var(--line-strong)';
  }
}
