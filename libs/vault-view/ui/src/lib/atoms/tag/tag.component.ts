import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type TagTone = 'default' | 'slip';

@Component({
  selector: 'vault-tag',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="vault-tag"
      [class.slip]="tone() === 'slip'"
      [attr.title]="title() || null"
    >
      @if (label()) {
        {{ label() }}
      } @else {
        <ng-content />
      }
    </span>
  `,
  styleUrl: './tag.component.css',
})
export class TagAtomComponent {
  public readonly label = input<string>('');
  public readonly tone = input<TagTone>('default');
  public readonly title = input<string>('');
}
