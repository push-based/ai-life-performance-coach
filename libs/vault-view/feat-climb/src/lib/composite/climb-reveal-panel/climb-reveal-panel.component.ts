import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import type {
  AssertionMarkValue,
  GenerateResultDto,
  RevealResultDto,
} from '@ai-coach/vault-view-data-access';
import {
  ButtonAtomComponent,
  ResultPanelAtomComponent,
} from '@ai-coach/vault-view-ui';

export interface MarkRowState {
  assertion: string;
  why: string;
  mark: AssertionMarkValue;
  correction: string;
}

@Component({
  selector: 'vault-climb-reveal-panel',
  imports: [ButtonAtomComponent, ResultPanelAtomComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './climb-reveal-panel.component.html',
  styleUrl: './climb-reveal-panel.component.css',
})
export class ClimbRevealPanelCompositeComponent {
  public readonly reveal = input.required<RevealResultDto>();
  public readonly markRows = input.required<readonly MarkRowState[]>();
  public readonly generatePreview = input<GenerateResultDto | null>(null);

  public readonly markChange = output<{
    index: number;
    mark: AssertionMarkValue;
  }>();
  public readonly correctionChange = output<{
    index: number;
    correction: string;
  }>();
  public readonly previewGenerate = output<void>();
  public readonly confirmGenerate = output<void>();

  public readonly reversedGroups = computed(() =>
    this.reveal().structure.groups.slice().reverse(),
  );

  public readonly buildsOnText = computed(() =>
    this.reveal()
      .structure.buildsOn.map((e) => `${e.from} → ${e.to}`)
      .join(' · '),
  );

  public conceptTitles(concepts: { title: string }[]): string {
    return concepts.map((c) => c.title).join(', ');
  }
}
