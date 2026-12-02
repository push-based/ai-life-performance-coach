import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import type { GraphNodeDto } from '@ai-coach/vault-view-data-access';
import {
  EyebrowAtomComponent,
  MetricTilesMoleculeComponent,
  NoteLinksMoleculeComponent,
  SectionCardAtomComponent,
  StepperMoleculeComponent,
  type MetricTileItem,
  type StepperItem,
} from '@ai-coach/vault-view-ui';
import {
  chapterFillOf,
  fillOfNode,
  GRAPH_STAGES,
  labelOf,
} from '@ai-coach/vault-view-util';

@Component({
  selector: 'vault-graph-book-detail',
  imports: [
    EyebrowAtomComponent,
    MetricTilesMoleculeComponent,
    NoteLinksMoleculeComponent,
    SectionCardAtomComponent,
    StepperMoleculeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './graph-book-detail.component.html',
  styleUrl: './graph-book-detail.component.css',
})
export class GraphBookDetailCompositeComponent {
  public readonly node = input.required<GraphNodeDto>();
  public readonly vaultName = input.required<string>();
  public readonly chapters = input.required<readonly GraphNodeDto[]>();
  public readonly complete = input.required<number>();
  public readonly progress = input.required<number>();
  public readonly total = input.required<number>();

  public readonly selectNode = output<string>();

  public readonly fill = computed(() => fillOfNode(this.node()));
  public readonly obsidianNotePath = computed(() =>
    this.node().id.replace(/\.md$/, ''),
  );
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
        'chapters complete — a chapter is complete once its summary is written',
      wide: true,
    },
  ]);

  public chapterBg(ch: GraphNodeDto): string {
    return chapterFillOf(ch) ?? 'var(--untouched)';
  }
}
