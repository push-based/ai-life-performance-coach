import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
} from '@angular/router';
import type { ThemeMode } from '@askesis/vault-view-util';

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
  templateUrl: './header.component.html',
  styleUrl: './header.component.css',
})
export class HeaderShellComponent {
  private readonly router = inject(Router, { optional: true });
  private readonly destroyRef = inject(DestroyRef);
  private readonly navRef = viewChild<ElementRef<HTMLElement>>('navEl');
  private readonly navTick = signal(0);

  public readonly title = input<string>('Vault');
  public readonly subtitle = input<string>('Second brain');
  public readonly theme = input<ThemeMode>('dark');
  public readonly present = input<boolean>(false);
  public readonly navItems = input<ShellNavItem[]>([
    { label: 'Graph', route: '/', title: 'Vault link graph', external: true },
    { label: 'Plans', route: '/plans', title: 'Plans: goals and effort' },
    { label: 'Climb', route: '/climb', title: 'Climb: seven learning steps' },
    { label: 'Raw', route: '/raw', title: 'Raw: handwritten daily notes' },
    {
      label: 'Learning',
      route: '/learning',
      title: 'Learning: skills and course roadmap',
    },
    {
      label: 'Reading',
      route: '/reading',
      title: 'Reading: library shelves and recommendations',
    },
  ]);

  public readonly themeToggle = output<void>();
  public readonly presentToggle = output<void>();
  public readonly refreshClick = output<void>();

  constructor() {
    const sub = this.router?.events.subscribe((ev) => {
      if (ev instanceof NavigationEnd) this.navTick.update((n) => n + 1);
    });
    this.destroyRef.onDestroy(() => sub?.unsubscribe());

    afterRenderEffect(() => {
      this.navTick();
      this.navItems();
      const nav = this.navRef()?.nativeElement;
      if (!nav || nav.scrollWidth <= nav.clientWidth) return;
      const active = nav.querySelector<HTMLElement>('.icon-btn.active');
      active?.scrollIntoView?.({
        inline: 'nearest',
        block: 'nearest',
        behavior: 'auto',
      });
    });
  }
}
