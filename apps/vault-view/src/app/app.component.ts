import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ShellStore } from '@ai-coach/vault-view-data-access';
import { ShellHeaderComponent } from '@ai-coach/vault-view-ui';
import { isGlobalShortcut } from '@ai-coach/vault-view-util';

@Component({
  selector: 'vault-root',
  imports: [RouterOutlet, ShellHeaderComponent],
  host: {
    '(document:keydown)': 'onKeydown($event)',
  },
  template: `
    <vault-shell-header
      [theme]="_shell.theme()"
      [present]="_shell.present()"
      (themeToggle)="_shell.toggleTheme()"
      (presentToggle)="_shell.togglePresent()"
      (refreshClick)="_shell.triggerRefresh()"
    />
    <main class="vault-main">
      <router-outlet />
    </main>
  `,
  styleUrl: './app.component.css',
})
export class AppComponent {
  public readonly _shell = inject(ShellStore);

  public onKeydown(ev: KeyboardEvent): void {
    if (!isGlobalShortcut(ev)) return;
    if (ev.key === 'p' || ev.key === 'P') {
      ev.preventDefault();
      this._shell.togglePresent();
    } else if (ev.key === 'Escape' && this._shell.present()) {
      ev.preventDefault();
      this._shell.setPresent(false);
    }
  }
}
