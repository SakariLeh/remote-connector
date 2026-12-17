import { Component, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { HeaderComponent } from './header/header';
import { CustomerOrdersComponent } from './customer-orders/customer-orders';
import { ExecutorBoardComponent } from './executor-board/executor-board';
import { ExecutorPortfolioComponent } from './executor-portfolio/executor-portfolio';
import { DASHBOARD_TEXT } from './dashboard-text';
import { AuthService } from '../../services/auth-service';
import { DashboardStateService } from '../../services/dashboard-state-service';
import { UserService } from '../../services/user-service';

@Component({
  selector: 'app-user-dashboard',
  imports: [
    HeaderComponent,
    CustomerOrdersComponent,
    ExecutorBoardComponent,
    ExecutorPortfolioComponent,
  ],
  standalone: true,
  templateUrl: './user-dashboard.html',
  styleUrl: './user-dashboard.css',
})
export class UserDashboardComponent {
  private readonly users = inject(UserService);
  private readonly auth = inject(AuthService);
  protected readonly state = inject(DashboardStateService);
  protected readonly error = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    try {
      const user = await firstValueFrom(this.users.getCurrentUser());
      this.state.user.set(user);
      this.auth.applyUser(user);
    } catch (error) {
      console.error('Unable to load dashboard data.', error);
      this.error.set(DASHBOARD_TEXT.errors.load);
    }
  }
}
