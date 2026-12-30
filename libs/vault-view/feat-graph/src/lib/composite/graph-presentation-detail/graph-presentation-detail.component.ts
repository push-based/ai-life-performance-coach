import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import type {
  ExpressionRawSource,
  GraphNodeDto,
} from '@askesis/vault-view-data-access';
import {
  ButtonAtomComponent,
  EntityListMoleculeComponent,
  EyebrowAtomComponent,
  MetricTilesMoleculeComponent,
  NoteLinksMoleculeComponent,
  SectionCardAtomComponent,
  StatusPillAtomComponent,
  type EntityListItem,
  type EntityListShape,
  type MetricTileItem,
} from '@askesis/vault-view-ui';
import {
  bucketOfNode,
  entityKindLabelOf,
  fillOfNode,
  GRAPH_BUCKETS,
  GRAPH_MASTERY,
  GRAPH_MASTERY_RING,
  GRAPH_PLAN_LEVELS,
  labelOf,
} from '@askesis/vault-view-util';

export interface SlidePhaseGroup {
  phase: string | null;
  slides: readonly GraphNodeDto[];
}

@Component({
  selector: 'vault-graph-presentation-detail',
  imports: [
    ButtonAtomComponent,
    EntityListMoleculeComponent,
    EyebrowAtomComponent,
    MetricTilesMoleculeComponent,
    NoteLinksMoleculeComponent,
    SectionCardAtomComponent,
    StatusPillAtomComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './graph-presentation-detail.component.html',
  styleUrl: './graph-presentation-detail.component.css',
})
export class GraphPresentationDetailCompositeComponent {
  public readonly node = input.required<GraphNodeDto>();
  public readonly vaultName = input.required<string>();
  public readonly slides = input.required<readonly GraphNodeDto[]>();
  public readonly expanded = input.required<boolean>();
  public readonly neighbors = input.required<readonly GraphNodeDto[]>();
  public readonly sourceConcepts = input<readonly GraphNodeDto[]>([]);
  public readonly sourceRawNotes = input<readonly ExpressionRawSource[]>([]);

  public readonly toggleExpand = output<string>();
  public readonly selectNode = output<string>();

  public readonly obsidianNotePath = computed(() =>
    this.node().id.replace(/\.md$/, ''),
  );
  public readonly isPublished = computed(
    () => this.node().expressionStatus === 'published',
  );
  public readonly statusLabel = computed(() =>
    this.isPublished() ? 'Published' : 'Draft',
  );
  public readonly statusColor = computed(() =>
    this.isPublished() ? 'var(--complete)' : 'var(--ws-draft)',
  );

  public readonly readyCount = computed(
    () => this.slides().filter((s) => s.slideStatus === 'ready').length,
  );
  public readonly promptedCount = computed(
    () => this.slides().filter((s) => s.slideStatus === 'prompted').length,
  );
  public readonly ideaCount = computed(() =>
    Math.max(
      0,
      this.slides().length - this.readyCount() - this.promptedCount(),
    ),
  );
  public readonly progressedCount = computed(
    () => this.readyCount() + this.promptedCount(),
  );
  public readonly progressPct = computed(() => {
    const total = this.slides().length;
    return total > 0 ? Math.round((this.progressedCount() / total) * 100) : 0;
  });
  public readonly readyPct = computed(() => {
    const total = this.slides().length;
    return total > 0 ? (this.readyCount() / total) * 100 : 0;
  });
  public readonly promptedPct = computed(() => {
    const total = this.slides().length;
    return total > 0 ? (this.promptedCount() / total) * 100 : 0;
  });
  public readonly progressColor = computed(() => {
    const total = this.slides().length;
    if (total === 0) return 'var(--muted)';
    if (this.readyCount() === total) return 'var(--complete)';
    if (this.progressedCount() > 0) return 'var(--bold)';
    return 'var(--muted)';
  });
  public readonly progressAriaLabel = computed(
    () =>
      `${this.progressedCount()} of ${this.slides().length} slides prompted or ready`,
  );

  public readonly progressTiles = computed<readonly MetricTileItem[]>(() => [
    { value: this.readyCount(), label: 'Ready' },
    { value: this.promptedCount(), label: 'Prompted' },
    { value: this.ideaCount(), label: 'Idea' },
  ]);

  public readonly phaseGroups = computed<readonly SlidePhaseGroup[]>(() => {
    const list = this.slides();
    if (!list.length) return [];
    const hasAnyPhase = list.some((s) => Boolean(s.slidePhase));
    if (!hasAnyPhase) {
      return [{ phase: null, slides: list }];
    }
    const groups: { phase: string | null; slides: GraphNodeDto[] }[] = [];
    for (const slide of list) {
      const phase = slide.slidePhase ?? 'Unassigned';
      const last = groups[groups.length - 1];
      if (last && last.phase === phase) {
        last.slides.push(slide);
      } else {
        groups.push({ phase, slides: [slide] });
      }
    }
    return groups;
  });

  public readonly sourceConceptItems = computed<readonly EntityListItem[]>(() =>
    this.sourceConcepts().map((c) => ({
      id: c.id,
      title: c.title,
      color: fillOfNode(c),
      shape: 'diamond',
      badgeLabel:
        c.mastery !== 'unsparred'
          ? labelOf(GRAPH_MASTERY, c.mastery)
          : undefined,
      badgeColor: GRAPH_MASTERY_RING[c.mastery] ?? 'var(--muted)',
    })),
  );

  public readonly sourceRawItems = computed<readonly EntityListItem[]>(() =>
    this.sourceRawNotes().map((entry) => ({
      id: entry.node.id,
      title: entry.node.title,
      subtitle: this.rawSourceSubtitle(entry),
      color: fillOfNode(entry.node),
      shape: 'square',
    })),
  );

  public readonly linkedItems = computed<readonly EntityListItem[]>(() => {
    const excluded = new Set<string>([
      ...this.slides().map((s) => s.id),
      ...this.sourceConcepts().map((c) => c.id),
      ...this.sourceRawNotes().map((r) => r.node.id),
    ]);
    return this.neighbors()
      .filter((m) => !excluded.has(m.id))
      .map((m) => ({
        id: m.id,
        title: m.title,
        subtitle: this.linkedSubtitle(m),
        color: fillOfNode(m),
        shape: this.shapeOf(m),
      }));
  });

  public readonly bucketLabel = computed(() =>
    labelOf(GRAPH_BUCKETS, bucketOfNode(this.node())),
  );

  public slideOrderLabel(slide: GraphNodeDto, index: number): string {
    return String(slide.slideOrder ?? index + 1).padStart(2, '0');
  }

  public slideStatusLabel(slide: GraphNodeDto): string {
    if (slide.slideStatus === 'ready') return 'Ready';
    if (slide.slideStatus === 'prompted') return 'Prompted';
    return 'Idea';
  }

  public slideStatusColor(slide: GraphNodeDto): string {
    if (slide.slideStatus === 'ready') return 'var(--complete)';
    if (slide.slideStatus === 'prompted') return 'var(--bold)';
    return 'var(--ws-draft)';
  }

  private rawSourceSubtitle(entry: ExpressionRawSource): string {
    const via = entry.viaConcepts;
    if (entry.direct && via.length === 0) return 'Direct source';
    if (!entry.direct && via.length === 1) return `Via ${via[0].title}`;
    if (!entry.direct && via.length > 1) return `Via ${via.length} concepts`;
    if (entry.direct && via.length === 1) return `Direct · via ${via[0].title}`;
    if (entry.direct && via.length > 1) {
      return `Direct · via ${via.length} concepts`;
    }
    return 'Direct source';
  }

  private shapeOf(m: GraphNodeDto): EntityListShape {
    if (m.expression) return 'pill';
    if (m.concept) return 'diamond';
    if (m.raw) return 'square';
    if (m.plan) return 'hexagon';
    return 'circle';
  }

  private linkedSubtitle(m: GraphNodeDto): string {
    if (m.expression) return entityKindLabelOf(m);
    return m.planLevel
      ? `${labelOf(GRAPH_PLAN_LEVELS, m.planLevel)} plan`
      : labelOf(GRAPH_BUCKETS, bucketOfNode(m));
  }
}
