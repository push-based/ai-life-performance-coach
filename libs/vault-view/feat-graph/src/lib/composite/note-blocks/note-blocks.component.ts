import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import type { NoteBlock } from '@ai-coach/vault-view-util';

@Component({
  selector: 'vault-note-blocks',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './note-blocks.component.html',
  styleUrl: './note-blocks.component.css',
})
export class NoteBlocksCompositeComponent {
  public readonly blocks = input.required<readonly NoteBlock[]>();
  public readonly targetExists = input.required<(target: string) => boolean>();
  public readonly linkSelect = output<string>();

  public hasTarget(target: string): boolean {
    return this.targetExists()(target);
  }
}
