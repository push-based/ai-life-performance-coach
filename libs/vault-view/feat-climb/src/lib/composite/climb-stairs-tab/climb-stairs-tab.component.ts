import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import type { ClimbConceptDto } from '@ai-coach/vault-view-data-access';
import { NoteLinksMoleculeComponent } from '@ai-coach/vault-view-ui';
import {
  CLIMB_STEP_HEADERS,
  CLIMB_STEPS,
  stairBox,
  type ClimbStepName,
} from '@ai-coach/vault-view-util';

@Component({
  selector: 'vault-climb-stairs-tab',
  imports: [NoteLinksMoleculeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './climb-stairs-tab.component.html',
  styleUrl: './climb-stairs-tab.component.css',
})
export class ClimbStairsTabCompositeComponent {
  public readonly concepts = input.required<readonly ClimbConceptDto[]>();
  public readonly selectedConcept = input<ClimbConceptDto | null>(null);
  public readonly selectedPath = input<string | null>(null);
  public readonly book = input<string | null>(null);
  public readonly vaultName = input.required<string>();
  public readonly animateTick = input<number>(0);

  public readonly conceptSelect = output<string>();

  public readonly steps = CLIMB_STEPS;
  public readonly headers = CLIMB_STEP_HEADERS;
  private readonly revealedSteps = signal<number>(CLIMB_STEPS.length);
  private timers: ReturnType<typeof setTimeout>[] = [];

  public readonly groupedConcepts = computed(() => {
    const byGroup = new Map<string, ClimbConceptDto[]>();
    const currentBook = this.book();
    for (const c of this.concepts()) {
      const key = (currentBook && c.groups?.[currentBook]) || 'No group';
      const list = byGroup.get(key) ?? [];
      list.push(c);
      byGroup.set(key, list);
    }
    return [...byGroup.entries()].map(([group, items]) => ({ group, items }));
  });

  public readonly showGroupHeaders = computed(() => {
    const groups = this.groupedConcepts();
    return groups.length > 1 || (groups[0] && groups[0].group !== 'No group');
  });

  constructor() {
    effect(() => {
      const tick = this.animateTick();
      this.clearTimers();
      if (tick === 0) {
        this.revealedSteps.set(CLIMB_STEPS.length);
        return;
      }
      this.revealedSteps.set(0);
      CLIMB_STEPS.forEach((_, i) => {
        const timer = setTimeout(
          () => {
            this.revealedSteps.set(i + 1);
          },
          350 + i * 650,
        );
        this.timers.push(timer);
      });
    });
  }

  public boxAt(index: number) {
    return stairBox(index);
  }

  public pipClass(c: ClimbConceptDto, step: ClimbStepName): string {
    if (c.steps[step]) return step === 'teach' ? 'pip teach' : 'pip done';
    return c.skipped.includes(step) ? 'pip skipped' : 'pip';
  }

  public pipTitle(c: ClimbConceptDto, step: ClimbStepName): string {
    const done = c.steps[step];
    if (done) return `${step}: ${done.date} · ${done.evidence}`;
    return c.skipped.includes(step) ? `${step}: skipped` : `${step}: open`;
  }

  public stepClass(
    c: ClimbConceptDto,
    step: ClimbStepName,
    index: number,
  ): string {
    const done = Boolean(c.steps[step]);
    return [
      'step',
      step === 'teach' ? 'teach' : '',
      done ? 'done' : '',
      !done && c.skipped.includes(step) ? 'skipped' : '',
      index >= this.revealedSteps() ? 'hide' : '',
    ]
      .filter(Boolean)
      .join(' ');
  }

  public stepTooltip(c: ClimbConceptDto, step: ClimbStepName): string {
    const done = c.steps[step];
    if (done) return `${step} · ${done.date}\n${done.evidence}`;
    return c.skipped.includes(step) ? `${step} · skipped` : `${step} · open`;
  }

  public chartLabel(c: ClimbConceptDto): string {
    const count = CLIMB_STEPS.filter((s) => Boolean(c.steps[s])).length;
    return `${c.title}: ${count} of 7 steps done`;
  }

  public stageSubtitle(c: ClimbConceptDto): string {
    const current = this.book();
    const book =
      current && (c.books ?? []).includes(current) ? current : c.book;
    return [book, (book && c.groups?.[book]) || null]
      .filter(Boolean)
      .join(' · ');
  }

  public booksSummary(c: ClimbConceptDto): string {
    return (c.books ?? [])
      .map((b) => `${b}: ${c.groups?.[b] || 'not grouped yet'}`)
      .join(' · ');
  }

  private clearTimers(): void {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
  }
}
