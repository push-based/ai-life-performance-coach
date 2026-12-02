import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { ButtonAtomComponent } from '../../atoms/button/button.component.js';

export type DrawerSurface = 'glass' | 'panel';

@Component({
  selector: 'vault-detail-drawer',
  imports: [ButtonAtomComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside
      class="vault-detail"
      [class.glass]="surface() === 'glass'"
      [class.panel]="surface() === 'panel'"
      [attr.aria-live]="ariaLive()"
      [attr.aria-label]="ariaLabel()"
    >
      @if (closable()) {
        <vault-button
          class="close-btn"
          size="sm"
          title="Close (Esc)"
          ariaLabel="Close details"
          (clicked)="closed.emit()"
        >
          ×
        </vault-button>
      }
      <ng-content />
    </aside>
  `,
  styleUrl: './detail-drawer.component.css',
})
export class DetailDrawerMoleculeComponent {
  public readonly surface = input<DrawerSurface>('glass');
  public readonly closable = input<boolean>(false);
  public readonly ariaLive = input<'polite' | 'off'>('polite');
  public readonly ariaLabel = input<string>('Details');

  public readonly closed = output<void>();
}
