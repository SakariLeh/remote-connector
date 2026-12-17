import { Component, HostListener, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../../services/auth-service';
import { DashboardStateService } from '../../../services/dashboard-state-service';
import type { Conversation, HeaderProfile, NotificationItem } from '../types';
import { MessagesButtonComponent } from './messages-button';
import { NotificationsButtonComponent } from './notifications-button';
import { RoleSwitcherComponent } from './role-switcher';
import { SearchBarComponent } from './search-bar';
import { ThemeToggleComponent } from './theme-toggle';
import { LogoComponent } from './logo';
import { UserMenuComponent } from './user-menu';

type OpenPopover = 'notifications' | 'messages' | 'user' | null;

const HEADER_MOCK_DATA: {
  profile: HeaderProfile;
  notifications: NotificationItem[];
  conversations: Conversation[];
} = {
  profile: {
    name: 'Guest',
    specialization: 'Frontend-разработчик',
    email: 'guest@workpulse.dev',
  },
  notifications: [
    {
      id: 'notification-1',
      title: 'Новый заказ по вашему профилю',
      text: 'Ищут frontend-разработчика для проекта на React.',
      createdAt: '5 минут назад',
      isRead: false,
    },
    {
      id: 'notification-2',
      title: 'Профиль обновлён',
      text: 'Ваш профиль исполнителя доступен заказчикам.',
      createdAt: 'Вчера',
      isRead: true,
    },
  ],
  conversations: [
    {
      id: 'conversation-1',
      peerName: 'Мария Иванова',
      lastMessage: 'Здравствуйте! Готовы обсудить детали проекта?',
      unreadCount: 2,
      updatedAt: '10 минут назад',
    },
  ],
};

@Component({
  selector: 'app-dashboard-header',
  imports: [
    LogoComponent,
    RoleSwitcherComponent,
    SearchBarComponent,
    ThemeToggleComponent,
    NotificationsButtonComponent,
    MessagesButtonComponent,
    UserMenuComponent,
  ],
  standalone: true,
  template: `
    <header class="dashboard-header">
      <nav class="dashboard-navbar bg-white dark:bg-gray-900" aria-label="Основная навигация">
        <div class="dashboard-header-inner">
          <app-dashboard-logo />
          <button
            class="navbar-toggle inline-flex items-center justify-center rounded-lg p-2 text-sm text-gray-500 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-gray-200 dark:text-gray-400 dark:hover:bg-gray-700 dark:focus:ring-gray-600 lg:hidden"
            type="button"
            data-collapse-toggle="dashboard-navbar-content"
            aria-controls="dashboard-navbar-content"
            [attr.aria-expanded]="mobileMenuOpen()"
            [attr.aria-label]="mobileMenuOpen() ? 'Закрыть меню' : 'Открыть меню'"
            (click)="toggleMobileMenu()"
          >
            @if (mobileMenuOpen()) {
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            } @else {
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            }
          </button>
          <div
            class="dashboard-header-menu hidden w-full lg:flex lg:w-auto"
            id="dashboard-navbar-content"
            [class.dashboard-header-menu-open]="mobileMenuOpen()"
          >
            <div class="dashboard-header-primary">
              <app-role-switcher />
              <app-dashboard-search (search)="search($event)" />
            </div>
            <div class="header-actions">
              <app-theme-toggle />
              <app-notifications-button
                [items]="notifications()"
                [hasUnread]="hasUnreadNotifications"
                [open]="openPopover() === 'notifications'"
                [toggle]="toggleNotifications"
              />
              <app-messages-button
                [conversations]="conversations()"
                [unreadCount]="unreadMessages"
                [open]="openPopover() === 'messages'"
                [toggle]="toggleMessages"
              />
              <span class="header-divider" aria-hidden="true"></span>
              <app-user-menu
                [user]="profile"
                [open]="openPopover() === 'user'"
                [toggle]="toggleUser"
                [logout]="logout"
              />
            </div>
          </div>
        </div>
      </nav>
    </header>
  `,
})
export class HeaderComponent {
  protected readonly state = inject(DashboardStateService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  protected readonly profile = HEADER_MOCK_DATA.profile;
  protected readonly notifications = signal<NotificationItem[]>(HEADER_MOCK_DATA.notifications);
  protected readonly conversations = signal<Conversation[]>(HEADER_MOCK_DATA.conversations);
  protected readonly openPopover = signal<OpenPopover>(null);
  protected readonly mobileMenuOpen = signal(false);

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        this.openPopover.set(null);
        this.mobileMenuOpen.set(false);
      });
  }

  get hasUnreadNotifications(): boolean {
    return this.notifications().some((notification) => !notification.isRead);
  }

  get unreadMessages(): number {
    return this.conversations().reduce((sum, conversation) => sum + conversation.unreadCount, 0);
  }

  readonly toggleNotifications = (): void => this.togglePopover('notifications');
  readonly toggleMessages = (): void => this.togglePopover('messages');
  readonly toggleUser = (): void => this.togglePopover('user');
  readonly logout = (): void => this.auth.logout();

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update((open) => !open);
    this.openPopover.set(null);
  }

  search(query: string): void {
    this.state.setCatalogSearch(query);
    this.mobileMenuOpen.set(false);
  }

  @HostListener('document:click', ['$event'])
  closeOnOutsideClick(event: MouseEvent): void {
    if (!(event.target instanceof Element)) {
      return;
    }
    if (!event.target.closest('.dashboard-header')) {
      this.openPopover.set(null);
      this.mobileMenuOpen.set(false);
      return;
    }
    const active = this.openPopover();
    if (!active) {
      return;
    }
    if (!event.target.closest(`[data-popover-root="${active}"]`)) {
      this.openPopover.set(null);
    }
  }

  @HostListener('document:keydown.escape')
  closeOnEscape(): void {
    const active = this.openPopover();
    if (!active && !this.mobileMenuOpen()) {
      return;
    }
    this.openPopover.set(null);
    this.mobileMenuOpen.set(false);
    if (active) {
      document.getElementById(`${active}-trigger`)?.focus();
    }
  }

  private togglePopover(popover: Exclude<OpenPopover, null>): void {
    this.openPopover.update((active) => (active === popover ? null : popover));
  }
}
