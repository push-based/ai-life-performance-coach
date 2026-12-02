import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import type { ThemeMode } from '@ai-coach/vault-view-util';

export interface ShellNavItem {
  label: string;
  route: string;
  title: string;
  external?: boolean;
}

@Component({
  selector: 'vault-shell-header',
  imports: [RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell-header.component.html',
  styleUrl: './shell-header.component.css',
})
export class ShellHeaderComponent {
  public readonly title = input<string>('Vault');
  public readonly subtitle = input<string>('Second brain');
  public readonly theme = input<ThemeMode>('dark');
  public readonly present = input<boolean>(false);
  public readonly navItems = input<ShellNavItem[]>([
    { label: 'Graph', route: '/', title: 'Vault link graph', external: true },
    { label: 'Plans', route: '/plans', title: 'Plans: goals and effort' },
    { label: 'Climb', route: '/climb', title: 'Climb: seven learning steps' },
  ]);

  public readonly themeToggle = output<void>();
  public readonly presentToggle = output<void>();
  public readonly refreshClick = output<void>();
}
