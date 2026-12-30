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
  ProgressGridMoleculeComponent,
  SectionCardAtomComponent,
  StatusPillAtomComponent,
  type EntityListItem,
  type ProgressGridCell,
} from '@askesis/vault-view-ui';
import {
  chapterFillOf,
  entityKindLabelOf,
  fillOfNode,
  GRAPH_CHAPTER_STATE_LABEL,
  GRAPH_MARK_FILL,
  GRAPH_MASTERY,
  GRAPH_MASTERY_RING,
  labelOf,
  pluralize,
} from '@askesis/vault-view-util';
import { SummaryEditorCompositeComponent } from '../summary-editor/summary-editor.component.js';

@Component({
  selector: 'vault-graph-chapter-detail',
  imports: [
    ButtonAtomComponent,
    EntityListMoleculeComponent,
    EyebrowAtomComponent,
    NoteLinksMoleculeComponent,
    ProgressGridMoleculeComponent,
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
  public readonly concepts = input<readonly GraphNodeDto[]>([]);
  public readonly expressions = input<readonly GraphNodeDto[]>([]);
  public readonly bookConceptCount = input<number>(0);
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

  public readonly pageCells = computed<readonly ProgressGridCell[]>(() =>
    this.pages().map((p) => ({
      id: String(p.page),
      label: String(p.page),
      title: `Page ${p.page}`,
      background: GRAPH_MARK_FILL[p.mark] ?? 'var(--untouched)',
      tone: p.empty ? 'empty' : p.mark === 'none' ? 'untouched' : 'filled',
      marked: p.summary,
    })),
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

  public readonly emptyConceptsText = computed(() => {
    const bookCount = this.bookConceptCount();
    if (bookCount > 0) {
      return `No concepts cite this chapter yet (${pluralize(bookCount, 'concept')} in this book).`;
    }
    return 'No concepts cite this chapter yet. Mark passages and synthesize concepts to link them here.';
  });

  public onSelectPageCell(cellId: string): void {
    const page = Number(cellId);
    if (Number.isFinite(page)) this.selectPage.emit(page);
  }
}
