import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { HeaderProfile } from '../types';
import { AvatarComponent } from '../ui/avatar';
import { DropdownComponent } from '../ui/dropdown';
import { DASHBOARD_TEXT } from '../dashboard-text';

@Component({
  selector: 'app-user-menu',
  imports: [AvatarComponent, DropdownComponent, RouterLink],
  standalone: true,
  template: `
    <div class="header-popover" data-popover-root="user">
      <button
        class="user-menu-trigger"
        id="user-trigger"
        type="button"
        [attr.aria-label]="text.userMenu.label"
        aria-haspopup="true"
        [attr.aria-expanded]="open()"
        aria-controls="user-panel"
        (click)="toggle()()"
      >
        <app-dashboard-avatar [initials]="nameInitial(user().name)" [label]="user().name" />
        <span class="user-menu-copy">
          <strong>{{ user().name }}</strong>
          <span>{{ user().specialization }}</span>
        </span>
        <svg class="user-menu-chevron" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="m7 10 5 5 5-5" />
        </svg>
      </button>
      <app-dashboard-dropdown [open]="open()" panelId="user-panel">
        <div class="user-menu-profile">
          <strong>{{ user().name }}</strong>
          <span>{{ user().specialization }}</span>
          <span>{{ user().email }}</span>
        </div>
        <nav class="user-menu-links" [attr.aria-label]="text.userMenu.label">
          <a routerLink="/profile" (click)="toggle()()">{{ text.userMenu.profile }}</a>
          <a routerLink="/profile" (click)="toggle()()">{{ text.userMenu.settings }}</a>
          <a routerLink="/profile" (click)="toggle()()">{{ text.userMenu.wallet }}</a>
          <span class="menu-divider"></span>
          <button type="button" (click)="logout()()">{{ text.userMenu.logout }}</button>
        </nav>
      </app-dashboard-dropdown>
    </div>
  `,
})
export class UserMenuComponent {
  readonly user = input.required<HeaderProfile>();
  readonly open = input(false);
  readonly toggle = input.required<() => void>();
  readonly logout = input.required<() => void>();
  protected readonly text = DASHBOARD_TEXT;

  protected nameInitial(name: string): string {
    return (name.trim()[0] ?? '?').toUpperCase();
  }
}
