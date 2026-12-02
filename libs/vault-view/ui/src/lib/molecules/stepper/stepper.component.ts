import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export interface StepperItem {
  name: string;
  done: boolean;
}

@Component({
  selector: 'vault-stepper',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="vault-stepper" [attr.aria-label]="ariaLabel()">
      @for (step of steps(); track step.name; let i = $index) {
        <li class="step" [class.done]="step.done">
          <i aria-hidden="true">{{ step.done ? '✓' : i + 1 }}</i>
          <span>{{ step.name }}</span>
        </li>
      }
    </ol>
  `,
  styleUrl: './stepper.component.css',
})
export class StepperMoleculeComponent {
  public readonly steps = input.required<readonly StepperItem[]>();
  public readonly ariaLabel = input<string>('Progress steps');
}
