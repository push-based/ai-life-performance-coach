import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import {
  ButtonAtomComponent,
  EyebrowAtomComponent,
} from '@askesis/vault-view-ui';

@Component({
  selector: 'vault-reading-empty-state',
  imports: [ButtonAtomComponent, EyebrowAtomComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="empty-card" aria-labelledby="reading-empty-heading">
      <vault-eyebrow label="Reading Area" color="var(--areas)" />
      <h2 id="reading-empty-heading">Your reading library is empty</h2>
      <p class="empty-copy">
        Start curating your Growth (non-fiction books and articles) and Fun
        (fiction books and comics) shelves with the <code>reading</code> agent:
      </p>
      <ol class="empty-steps">
        <li>
          Run <code>reading-profile</code> to set your focus horizon, favorite
          growth categories, and fiction genres in
          <code>2.Areas/Reading/Profile.md</code>.
        </li>
        <li>
          Add items via <code>upsert_reading</code> into
          <code>2.Areas/Reading/Library/</code> with status, year, rating, and
          page progress.
        </li>
        <li>
          Use <code>discover-reading</code> to search the web and rank new
          candidates with Basal.
        </li>
      </ol>
      <div class="empty-actions">
        <vault-button (clicked)="refresh.emit()">Refresh</vault-button>
      </div>
    </section>
  `,
  styleUrl: './empty-state.component.css',
})
export class ReadingEmptyStateCompositeComponent {
  public readonly refresh = output<void>();
}
