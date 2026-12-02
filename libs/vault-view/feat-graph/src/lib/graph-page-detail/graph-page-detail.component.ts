import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import {
  ButtonComponent,
  EyebrowComponent,
  NoteLinksComponent,
  PagerComponent,
  SectionCardComponent,
  StatusPillComponent,
} from '@ai-coach/vault-view-ui';
import { PassageEditorComponent } from '../passage-editor/passage-editor.component.js';

@Component({
  selector: 'vault-graph-page-detail',
  imports: [
    ButtonComponent,
    EyebrowComponent,
    NoteLinksComponent,
    PagerComponent,
    SectionCardComponent,
    StatusPillComponent,
    PassageEditorComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './graph-page-detail.component.html',
  styleUrl: './graph-page-detail.component.css',
})
export class GraphPageDetailComponent {
  public readonly chapterId = input.required<string>();
  public readonly chapterTitle = input.required<string>();
  public readonly pageNumber = input.required<number>();
  public readonly pageIndex = input.required<number>();
  public readonly totalPages = input.required<number>();
  public readonly vaultName = input.required<string>();
  public readonly obsidianNotePath = input.required<string>();
  public readonly markLabel = input.required<string>();
  public readonly markColor = input.required<string>();
  public readonly hasSummary = input<boolean>(false);
  public readonly hasPrev = input<boolean>(false);
  public readonly hasNext = input<boolean>(false);

  public readonly openFocus = output<void>();
  public readonly backToChapter = output<void>();
  public readonly stepPage = output<-1 | 1>();
}
