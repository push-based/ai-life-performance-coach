import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import type { GraphNodeDto } from '@ai-coach/vault-view-data-access';
import {
  ButtonAtomComponent,
  EyebrowAtomComponent,
  NoteLinksMoleculeComponent,
  SectionCardAtomComponent,
  StatusPillAtomComponent,
} from '@ai-coach/vault-view-ui';
import {
  chapterFillOf,
  GRAPH_CHAPTER_STATE_LABEL,
  GRAPH_MARK_FILL,
} from '@ai-coach/vault-view-util';
import { SummaryEditorCompositeComponent } from '../summary-editor/summary-editor.component.js';

@Component({
  selector: 'vault-graph-chapter-detail',
  imports: [
    ButtonAtomComponent,
    EyebrowAtomComponent,
    NoteLinksMoleculeComponent,
    SectionCardAtomComponent,
    StatusPillAtomComponent,
    SummaryEditorCompositeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './graph-chapter-detail.component.html',
  styleUrl: './graph-chapter-detail.component.css',
})
export class GraphChapterDetailCompositeComponent {
  public readonly node = input.required<GraphNodeDto>();
  public readonly parentBook = input<GraphNodeDto | null>(null);
  public readonly vaultName = input.required<string>();
  public readonly chapterSummary = input<string | null>(null);
  public readonly saveSummaryFn =
    input.required<(text: string) => Promise<boolean>>();

  public readonly selectNode = output<string>();
  public readonly selectPage = output<number>();
  public readonly openFocus = output<number>();

  public readonly chapterBg = computed(
    () => chapterFillOf(this.node()) ?? 'var(--untouched)',
  );
  public readonly pages = computed(() => this.node().distill?.pages ?? []);
  public readonly stateLabel = computed(() => {
    const state = this.node().distill?.state ?? '';
    return GRAPH_CHAPTER_STATE_LABEL[state] ?? state;
  });
  public readonly obsidianNotePath = computed(() =>
    this.node().id.replace(/\.md$/, ''),
  );

  public pageFill(mark: string): string {
    return GRAPH_MARK_FILL[mark] ?? 'var(--untouched)';
  }
}
