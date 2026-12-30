import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import type { GraphNodeDto } from '@askesis/vault-view-data-access';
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
  climbNoteHref,
  entityKindLabelOf,
  fillOfNode,
  GRAPH_BUCKETS,
  GRAPH_MASTERY,
  GRAPH_MASTERY_RING,
  GRAPH_PLAN_LEVELS,
  GRAPH_WORKSTREAM_STATES,
  labelOf,
  workstreamFillOf,
} from '@askesis/vault-view-util';
import { NoteReaderSmartComponent } from '../../smart/note-reader/note-reader.component.js';

@Component({
  selector: 'vault-graph-note-detail',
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
  templateUrl: './graph-note-detail.component.html',
  styleUrl: './graph-note-detail.component.css',
})
export class GraphNoteDetailCompositeComponent {
  public readonly node = input.required<GraphNodeDto>();
  public readonly vaultName = input.required<string>();
  public readonly neighbors = input.required<readonly GraphNodeDto[]>();
  public readonly sourceNodes = input<readonly GraphNodeDto[]>([]);
  public readonly expressions = input<readonly GraphNodeDto[]>([]);
  public readonly projectNotes = input<readonly GraphNodeDto[]>([]);
  public readonly workstreams = input<readonly GraphNodeDto[]>([]);

  public readonly selectNode = output<string>();

  public readonly fill = computed(() => fillOfNode(this.node()));
  public readonly obsidianNotePath = computed(() =>
    this.node().id.replace(/\.md$/, ''),
  );
  public readonly climbHref = computed(() => climbNoteHref(this.node().id));

  public readonly kindLabel = computed(() => entityKindLabelOf(this.node()));

  public readonly sourceItems = computed<readonly EntityListItem[]>(() =>
    this.sourceNodes().map((m) => ({
      id: m.id,
      title: m.title,
      subtitle:
        m.rawRole === 'index'
          ? 'Book'
          : m.rawRole === 'chapter'
            ? 'Chapter'
            : 'Raw source',
      color: fillOfNode(m),
      shape: 'square',
    })),
  );

  public readonly projectNoteItems = computed<readonly EntityListItem[]>(() =>
    this.projectNotes().map((m) => ({
      id: m.id,
      title: m.title,
      subtitle: 'Project note',
      color: fillOfNode(m),
      shape: 'circle',
    })),
  );

  public readonly workstreamItems = computed<readonly EntityListItem[]>(() =>
    this.workstreams().map((m) => ({
      id: m.id,
      title: m.title,
      subtitle: m.workstreamStatus
        ? this.workstreamStateLabel(m.workstreamStatus)
        : 'Workstream',
      color: fillOfNode(m),
      shape: 'circle',
    })),
  );

  public readonly expressionItems = computed<readonly EntityListItem[]>(() =>
    this.expressions().map((expr) => ({
      id: expr.id,
      title: expr.title,
      subtitle: `${entityKindLabelOf(expr)}${expr.publishedOn ? ' · ' + expr.publishedOn : ''}`,
      color: 'var(--expression)',
      shape: 'pill',
      badgeLabel: expr.expressionStatus === 'published' ? 'Published' : 'Draft',
      badgeColor:
        expr.expressionStatus === 'published'
          ? 'var(--complete)'
          : 'var(--ws-draft)',
    })),
  );

  public readonly linkedItems = computed<readonly EntityListItem[]>(() => {
    const excludedIds = new Set<string>([
      ...(this.node().concept ? this.sourceNodes().map((s) => s.id) : []),
      ...this.expressions().map((e) => e.id),
    ]);
    return this.neighbors()
      .filter((m) => !excludedIds.has(m.id))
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

  public workstreamStateLabel(status: string): string {
    return labelOf(GRAPH_WORKSTREAM_STATES, status);
  }

  public workstreamColor(status: GraphNodeDto['workstreamStatus']): string {
    return workstreamFillOf(status);
  }

  public masteryLabel(mastery: string): string {
    return labelOf(GRAPH_MASTERY, mastery);
  }

  public masteryColor(mastery: GraphNodeDto['mastery']): string {
    return GRAPH_MASTERY_RING[mastery] ?? 'var(--muted)';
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
