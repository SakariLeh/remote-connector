import { Component, inject, signal, viewChild } from '@angular/core';
import {
  ActivatedRoute,
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter, firstValueFrom } from 'rxjs';
import { HeaderComponent } from './header/header';
import { DASHBOARD_TEXT } from './dashboard-text';
import type { UserRole } from './types';
import { AuthService } from '../../services/auth-service';
import { DashboardStateService } from '../../services/dashboard-state-service';
import { MessagesService } from '../../services/messages-service';
import { NotificationsService } from '../../services/notifications-service';
import { UserService } from '../../services/user-service';

@Component({
  selector: 'app-user-dashboard',
  imports: [HeaderComponent, RouterOutlet, RouterLink, RouterLinkActive],
  standalone: true,
  templateUrl: './user-dashboard.html',
  styleUrl: './user-dashboard.css',
})
export class UserDashboardComponent {
  private readonly users = inject(UserService);
  private readonly auth = inject(AuthService);
  private readonly notificationsService = inject(NotificationsService);
  private readonly messagesService = inject(MessagesService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly state = inject(DashboardStateService);
  protected readonly text = DASHBOARD_TEXT;
  protected readonly error = signal<string | null>(null);
  private readonly dashboardHeader = viewChild.required(HeaderComponent);

  constructor() {
    this.syncRoleFromRoute();
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.syncRoleFromRoute());
  }

  async ngOnInit(): Promise<void> {
    try {
      const [user, notifications, conversations] = await Promise.all([
        firstValueFrom(this.users.getCurrentUser()),
        firstValueFrom(this.notificationsService.getNotifications()),
        firstValueFrom(this.messagesService.getConversations()),
      ]);
      this.state.user.set(user);
      this.auth.applyUser(user);
      this.dashboardHeader().setData(notifications, conversations);
    } catch (error) {
      console.error('Unable to load dashboard data.', error);
      this.error.set(DASHBOARD_TEXT.errors.load);
    }
  }

  private syncRoleFromRoute(): void {
    const role = (this.route.firstChild?.snapshot.data['role'] as UserRole | undefined) ?? 'executor';
    if (this.state.role() !== role) {
      this.state.setRole(role);
      this.state.setCatalogSearch('');
    }
  }
}
