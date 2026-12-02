import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type ResultPanelTone = 'default' | 'error';

@Component({
  selector: 'vault-result-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="vault-result"
      [class.error]="tone() === 'error'"
      [attr.role]="role()"
    >
      <ng-content />
    </div>
  `,
  styleUrl: './result-panel.component.css',
})
export class ResultPanelAtomComponent {
  public readonly tone = input<ResultPanelTone>('default');
  public readonly role = input<'status' | 'alert' | 'region'>('status');
}
