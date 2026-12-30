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
  NoteLinksMoleculeComponent,
  SectionCardAtomComponent,
  StatusPillAtomComponent,
  type EntityListItem,
  type EntityListShape,
} from '@askesis/vault-view-ui';
import {
  bucketOfNode,
  entityKindLabelOf,
  fillOfNode,
  GRAPH_BUCKETS,
  GRAPH_EXPRESSION_KINDS,
  GRAPH_MASTERY,
  GRAPH_MASTERY_RING,
  GRAPH_PLAN_LEVELS,
  labelOf,
} from '@askesis/vault-view-util';
import { NoteReaderSmartComponent } from '../../smart/note-reader/note-reader.component.js';

@Component({
  selector: 'vault-graph-expression-detail',
  imports: [
    ButtonAtomComponent,
    EntityListMoleculeComponent,
    EyebrowAtomComponent,
    NoteLinksMoleculeComponent,
    SectionCardAtomComponent,
    StatusPillAtomComponent,
    NoteReaderSmartComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './graph-expression-detail.component.html',
  styleUrl: './graph-expression-detail.component.css',
})
export class GraphExpressionDetailCompositeComponent {
  public readonly node = input.required<GraphNodeDto>();
  public readonly vaultName = input.required<string>();
  public readonly neighbors = input.required<readonly GraphNodeDto[]>();
  public readonly sourceConcepts = input<readonly GraphNodeDto[]>([]);
  public readonly sourceRawNotes = input<readonly ExpressionRawSource[]>([]);

  public readonly selectNode = output<string>();

  public readonly obsidianNotePath = computed(() =>
    this.node().id.replace(/\.md$/, ''),
  );
  public readonly kindLabel = computed(() => entityKindLabelOf(this.node()));
  public readonly kindShortLabel = computed(
    () =>
      labelOf(GRAPH_EXPRESSION_KINDS, this.node().expressionKind) ||
      'Expression',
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
    const provenIds = new Set<string>([
      ...this.sourceConcepts().map((c) => c.id),
      ...this.sourceRawNotes().map((r) => r.node.id),
    ]);
    return this.neighbors()
      .filter((m) => !provenIds.has(m.id))
      .map((m) => ({
        id: m.id,
        title: m.title,
        subtitle: this.linkedSubtitle(m),
        color: fillOfNode(m),
        shape: this.shapeOf(m),
      }));
  });

  public bucketLabel(n: GraphNodeDto): string {
    return labelOf(GRAPH_BUCKETS, bucketOfNode(n));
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
      : this.bucketLabel(m);
  }
}
