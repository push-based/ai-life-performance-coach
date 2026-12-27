import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import type { RawUploadProgress } from '@ai-coach/vault-view-data-access';
import { ButtonAtomComponent } from '@ai-coach/vault-view-ui';

@Component({
  selector: 'vault-raw-upload-feedback',
  imports: [ButtonAtomComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './raw-upload-feedback.component.html',
  styleUrl: './raw-upload-feedback.component.css',
})
export class RawUploadFeedbackCompositeComponent {
  public readonly uploading = input<boolean>(false);
  public readonly progress = input<RawUploadProgress | null>(null);
  public readonly success = input<string | null>(null);
  public readonly errors = input<readonly string[]>([]);

  public readonly dismissed = output<void>();
}
