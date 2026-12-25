import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import {
  EntityListMoleculeComponent,
  EyebrowAtomComponent,
  MetricTilesMoleculeComponent,
  SectionCardAtomComponent,
  type EntityListItem,
  type MetricTileItem,
} from '@ai-coach/vault-view-ui';

export interface StatBarItem {
  key: string;
  name: string;
  value: number;
  color: string;
}

export interface BookOverviewItem {
  id: string;
  title: string;
  fill: string;
  summary: string;
}

@Component({
  selector: 'vault-graph-overview-detail',
  imports: [
    EntityListMoleculeComponent,
    EyebrowAtomComponent,
    MetricTilesMoleculeComponent,
    SectionCardAtomComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './graph-overview-detail.component.html',
  styleUrl: './graph-overview-detail.component.css',
})
export class GraphOverviewDetailCompositeComponent {
  public readonly vaultName = input.required<string>();
  public readonly overviewTiles = input.required<readonly MetricTileItem[]>();
  public readonly bucketStats = input.required<readonly StatBarItem[]>();
  public readonly masteryStats = input.required<readonly StatBarItem[]>();
  public readonly books = input.required<readonly BookOverviewItem[]>();
  public readonly totalNodes = input.required<number>();
  public readonly totalSparrable = input.required<number>();

  public readonly selectNode = output<string>();

  public readonly nonZeroBuckets = computed(() =>
    this.bucketStats().filter((b) => b.value > 0),
  );
  public readonly nonZeroMastery = computed(() =>
    this.masteryStats().filter((m) => m.value > 0),
  );
  public readonly bookItems = computed<readonly EntityListItem[]>(() =>
    this.books().map((b) => ({
      id: b.id,
      title: b.title,
      subtitle: b.summary,
      color: b.fill,
      shape: 'square',
    })),
  );
}
