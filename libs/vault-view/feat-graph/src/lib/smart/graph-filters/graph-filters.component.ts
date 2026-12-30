import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  inject,
  output,
  viewChild,
} from '@angular/core';
import { GraphStore } from '@askesis/vault-view-data-access';
import {
  bucketOfNode,
  GRAPH_BUCKETS,
  GRAPH_EXPRESSION_KINDS,
  GRAPH_KINDS,
  GRAPH_MASTERY,
  GRAPH_MASTERY_RING,
  GRAPH_PLAN_LEVELS,
  GRAPH_WORKSTREAM_STATES,
  kindOfNode,
  type GraphBucketKey,
  type GraphExpressionKindKey,
  type GraphKindKey,
  type GraphMasteryKey,
  type GraphWorkstreamStateKey,
} from '@askesis/vault-view-util';

@Component({
  selector: 'vault-graph-filters-smart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './graph-filters.component.html',
  styleUrl: './graph-filters.component.css',
})
export class GraphFiltersSmartComponent {
  public readonly store = inject(GraphStore);
  public readonly searchSubmit = output<void>();
  private readonly searchRef =
    viewChild<ElementRef<HTMLInputElement>>('searchInput');

  public readonly buckets = GRAPH_BUCKETS;
  public readonly kinds = GRAPH_KINDS;
  public readonly expressionKinds = GRAPH_EXPRESSION_KINDS;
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
    this.store.setQuery('');
    inputEl.blur();
  }

  public bucketCount(key: GraphBucketKey): number {
    return this.store.nodes().filter((n) => bucketOfNode(n) === key).length;
  }

  public kindCount(key: GraphKindKey): number {
    return this.store.nodes().filter((n) => kindOfNode(n) === key).length;
  }

  public expressionKindCount(key: GraphExpressionKindKey): number {
    return this.store
      .nodes()
      .filter((n) => n.expression && n.expressionKind === key).length;
  }

  public planLevelCount(key: string): number {
    return this.store.nodes().filter((n) => n.planLevel === key).length;
  }

  public workstreamStateCount(key: GraphWorkstreamStateKey): number {
    return this.store
      .nodes()
      .filter(
        (n) =>
          n.workstream && n.bucket === 'projects' && n.workstreamStatus === key,
      ).length;
  }

  public masteryCount(key: GraphMasteryKey): number {
    return this.store
      .nodes()
      .filter((n) => !n.raw && !n.expression && n.mastery === key).length;
  }

  public masteryColor(key: GraphMasteryKey): string {
    return GRAPH_MASTERY_RING[key] ?? 'var(--line-strong)';
  }
}
