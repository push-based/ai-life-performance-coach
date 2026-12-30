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
} from '@askesis/vault-view-ui';
import {
  fillOfNode,
  GRAPH_MASTERY,
  GRAPH_MASTERY_RING,
  labelOf,
} from '@askesis/vault-view-util';
import { NoteReaderSmartComponent } from '../../smart/note-reader/note-reader.component.js';

@Component({
  selector: 'vault-graph-slide-detail',
  imports: [
    ButtonAtomComponent,
    EntityListMoleculeComponent,
    EyebrowAtomComponent,
    NoteLinksMoleculeComponent,
    NoteReaderSmartComponent,
    SectionCardAtomComponent,
    StatusPillAtomComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './graph-slide-detail.component.html',
  styleUrl: './graph-slide-detail.component.css',
})
export class GraphSlideDetailCompositeComponent {
  public readonly node = input.required<GraphNodeDto>();
  public readonly parentPresentation = input<GraphNodeDto | null>(null);
  public readonly vaultName = input.required<string>();
  public readonly concepts = input<readonly GraphNodeDto[]>([]);
  public readonly prevSlideId = input<string | null>(null);
  public readonly nextSlideId = input<string | null>(null);

  public readonly selectNode = output<string>();

  public readonly obsidianNotePath = computed(() =>
    this.node().id.replace(/\.md$/, ''),
  );

  public readonly statusLabel = computed(() => {
    const status = this.node().slideStatus;
    if (status === 'ready') return 'Ready';
    if (status === 'prompted') return 'Prompted';
    return 'Idea';
  });

  public readonly statusColor = computed(() => {
    const status = this.node().slideStatus;
    if (status === 'ready') return 'var(--complete)';
    if (status === 'prompted') return 'var(--bold)';
    return 'var(--ws-draft)';
  });

  public readonly orderPhaseLabel = computed(() => {
    const n = this.node();
    const num =
      n.slideOrder !== null && n.slideOrder !== undefined
        ? `#${String(n.slideOrder).padStart(2, '0')}`
        : null;
    const phase = n.slidePhase;
    if (num && phase) return `${num} · ${phase}`;
    return num ?? phase ?? null;
  });

  public readonly personalNoteLabel = computed(() =>
    this.node().hasPersonalNote ? 'Personal note ✓' : 'Needs personal note',
  );

  public readonly personalNoteColor = computed(() =>
    this.node().hasPersonalNote ? 'var(--complete)' : 'var(--slip)',
  );

  public readonly conceptItems = computed<readonly EntityListItem[]>(() =>
    this.concepts().map((c) => ({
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
}
