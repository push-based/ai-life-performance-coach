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
  MetricTilesMoleculeComponent,
  NoteLinksMoleculeComponent,
  ProgressGridMoleculeComponent,
  SectionCardAtomComponent,
  StatusPillAtomComponent,
  StepperMoleculeComponent,
  type EntityListItem,
  type MetricTileItem,
  type ProgressGridCell,
  type StepperItem,
} from '@askesis/vault-view-ui';
import {
  chapterFillOf,
  climbBookHref,
  entityKindLabelOf,
  fillOfNode,
  GRAPH_MASTERY,
  GRAPH_MASTERY_RING,
  GRAPH_STAGES,
  labelOf,
  pluralize,
} from '@askesis/vault-view-util';

@Component({
  selector: 'vault-graph-book-detail',
  imports: [
    ButtonAtomComponent,
    EntityListMoleculeComponent,
    EyebrowAtomComponent,
    MetricTilesMoleculeComponent,
    NoteLinksMoleculeComponent,
    ProgressGridMoleculeComponent,
    SectionCardAtomComponent,
    StatusPillAtomComponent,
    StepperMoleculeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './graph-book-detail.component.html',
  styleUrl: './graph-book-detail.component.css',
})
export class GraphBookDetailCompositeComponent {
  public readonly node = input.required<GraphNodeDto>();
  public readonly vaultName = input.required<string>();
  public readonly entityLabel = input<string>('Book');
  public readonly unitLabel = input<string>('chapters');
  public readonly chapters = input.required<readonly GraphNodeDto[]>();
  public readonly complete = input.required<number>();
  public readonly progress = input.required<number>();
  public readonly total = input.required<number>();
  public readonly concepts = input<readonly GraphNodeDto[]>([]);
  public readonly readingNotes = input<readonly GraphNodeDto[]>([]);
  public readonly expressions = input<readonly GraphNodeDto[]>([]);

  public readonly selectNode = output<string>();

  public readonly fill = computed(() => fillOfNode(this.node()));
  public readonly obsidianNotePath = computed(() =>
    this.node().id.replace(/\.md$/, ''),
  );
  public readonly climbHref = computed(() => climbBookHref(this.node().title));
  public readonly stageLabel = computed(() =>
    labelOf(GRAPH_STAGES, this.node().stage),
  );

  public readonly steps = computed<readonly StepperItem[]>(() => {
    const b = this.node();
    return [
      { name: 'Read', done: Boolean(b.readOn) },
      { name: 'Notes', done: (b.notesFrom?.length ?? 0) > 0 },
      { name: 'Distilling', done: this.complete() + this.progress() > 0 },
      {
        name: 'Distilled',
        done: this.total() > 0 && this.complete() === this.total(),
      },
      { name: 'Concepts', done: (b.conceptsFrom?.length ?? 0) > 0 },
    ];
  });

  public readonly tiles = computed<readonly MetricTileItem[]>(() => [
    {
      value: `${this.complete()} / ${this.total()}`,
      label:
        this.unitLabel() === 'lessons'
          ? 'lessons complete — mark a lesson done or add a summary to complete it'
          : 'chapters complete — a chapter is complete once its summary is written',
      wide: true,
    },
  ]);

  public readonly chapterCells = computed<readonly ProgressGridCell[]>(() =>
    this.chapters().map((ch, i) => {
      const state = ch.distill?.state ?? 'untouched';
      return {
        id: ch.id,
        label: String(i + 1),
        title: ch.title,
        background: chapterFillOf(ch) ?? 'var(--untouched)',
        tone: state === 'untouched' ? 'untouched' : 'filled',
      };
    }),
  );

  public readonly conceptItems = computed<readonly EntityListItem[]>(() =>
    this.concepts().map((c) => ({
      id: c.id,
      title: c.title,
      color: fillOfNode(c),
      shape: 'diamond',
      badgeLabel: labelOf(GRAPH_MASTERY, c.mastery),
      badgeColor: GRAPH_MASTERY_RING[c.mastery] ?? 'var(--muted)',
    })),
  );

  public readonly conceptRollup = computed(() => {
    const list = this.concepts();
    if (!list.length) return { label: '0 concepts', color: 'var(--muted)' };
    const passed = list.filter(
      (c) => c.mastery === 'tier1_passed' || c.mastery === 'tier2_passed',
    ).length;
    if (passed === list.length) {
      return {
        label: `${passed}/${list.length} mastered`,
        color: 'var(--tier2)',
      };
    }
    return {
      label: `${pluralize(list.length, 'concept')} · ${passed} sparred`,
      color: passed > 0 ? 'var(--tier1)' : 'var(--accent)',
    };
  });

  public readonly readingNoteItems = computed<readonly EntityListItem[]>(() =>
    this.readingNotes().map((n) => ({
      id: n.id,
      title: n.title,
      subtitle: n.id,
      color: fillOfNode(n),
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
}
