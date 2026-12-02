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
  NoteLinksMoleculeComponent,
  SectionCardAtomComponent,
  StatusPillAtomComponent,
} from '@ai-coach/vault-view-ui';
import {
  bucketOfNode,
  fillOfNode,
  GRAPH_BUCKETS,
  GRAPH_MASTERY,
  GRAPH_MASTERY_RING,
  GRAPH_PLAN_LEVELS,
  GRAPH_WORKSTREAM_STATES,
  labelOf,
  workstreamFillOf,
} from '@ai-coach/vault-view-util';
import { NoteReaderSmartComponent } from '../../smart/note-reader/note-reader.component.js';

@Component({
  selector: 'vault-graph-note-detail',
  imports: [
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

  public readonly selectNode = output<string>();

  public readonly fill = computed(() => fillOfNode(this.node()));
  public readonly obsidianNotePath = computed(() =>
    this.node().id.replace(/\.md$/, ''),
  );

  public readonly kindLabel = computed(() => {
    const n = this.node();
    if (n.concept) return 'Concept note';
    if (n.raw) return 'Raw resource';
    if (n.workstream) return 'Workstream';
    if (n.project) return 'Project';
    if (n.plan) {
      return n.planLevel
        ? `${labelOf(GRAPH_PLAN_LEVELS, n.planLevel)} plan`
        : 'Plan';
    }
    return 'Note';
  });

  public fillOf(n: GraphNodeDto): string {
    return fillOfNode(n);
  }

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

  public linkedSubtitle(m: GraphNodeDto): string {
    return m.planLevel
      ? `${labelOf(GRAPH_PLAN_LEVELS, m.planLevel)} plan`
      : this.bucketLabel(m);
  }
}
