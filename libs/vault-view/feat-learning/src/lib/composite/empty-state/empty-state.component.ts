import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import {
  ButtonAtomComponent,
  EyebrowAtomComponent,
  GlassCardAtomComponent,
} from '@askesis/vault-view-ui';

@Component({
  selector: 'vault-learning-empty-state',
  imports: [ButtonAtomComponent, EyebrowAtomComponent, GlassCardAtomComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './empty-state.component.html',
  styleUrl: './empty-state.component.css',
})
export class LearningEmptyStateCompositeComponent {
  public readonly refresh = output<void>();
}
