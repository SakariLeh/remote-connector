import { Injectable, signal } from '@angular/core';
import type { User, UserRole } from '../components/dashboard/types';

export type ExecutorView = 'feed' | 'portfolio';

@Injectable({ providedIn: 'root' })
export class DashboardStateService {
  readonly role = signal<UserRole>('executor');
  readonly user = signal<User | null>(null);
  readonly catalogSearch = signal('');
  readonly executorView = signal<ExecutorView>('feed');

  setRole(role: UserRole): void {
    this.role.set(role);
  }

  setCatalogSearch(query: string): void {
    this.catalogSearch.set(query.trim());
  }

  setExecutorView(view: ExecutorView): void {
    this.executorView.set(view);
  }
}
