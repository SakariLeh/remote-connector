import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CreateOrderComponent } from '../create-order/create-order';
import { DASHBOARD_TEXT } from '../dashboard-text';
import { DashboardStateService } from '../../../services/dashboard-state-service';
import {
  ACTOR_STATUS_LABEL,
  TASK_STATUS_LABEL,
  Task,
  TaskAssignment,
  TaskService,
  TaskStatus,
} from '../../../services/task-service';

type CustomerTab = 'all' | 'open' | 'in_work' | 'completed';

@Component({
  selector: 'app-customer-orders',
  imports: [RouterLink, CreateOrderComponent, DatePipe, DecimalPipe],
  standalone: true,
  templateUrl: './customer-orders.html',
  styleUrl: './customer-orders.css',
})
export class CustomerOrdersComponent implements OnInit {
  private readonly tasksApi = inject(TaskService);
  protected readonly state = inject(DashboardStateService);

  protected readonly text = DASHBOARD_TEXT.customerOrders;
  protected readonly statusLabel = TASK_STATUS_LABEL;
  protected readonly actorStatusLabel = ACTOR_STATUS_LABEL;
  protected readonly published = signal<Task[]>([]);
  protected readonly assignments = signal<TaskAssignment[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly actionPending = signal(false);
  protected readonly activeTab = signal<CustomerTab>('all');

  protected readonly activeCount = computed(
    () =>
      this.published().filter(
        (t) => t.status === 'new' || t.status === 'assigned' || t.status === 'in_progress',
      ).length,
  );
  protected readonly openCount = computed(
    () => this.published().filter((t) => t.status === 'new').length,
  );
  protected readonly inWorkCount = computed(
    () =>
      this.published().filter((t) => t.status === 'assigned' || t.status === 'in_progress').length,
  );
  protected readonly completedCount = computed(
    () => this.published().filter((t) => t.status === 'completed').length,
  );
  protected readonly responsesCount = computed(
    () => this.assignments().filter((row) => row.actor_status === 1).length,
  );

  protected readonly filteredTasks = computed(() => {
    const tab = this.activeTab();
    const query = this.state.catalogSearch().trim().toLowerCase();

    return this.published().filter((task) => {
      const matchesTab =
        tab === 'all' ||
        (tab === 'open' && task.status === 'new') ||
        (tab === 'in_work' && (task.status === 'assigned' || task.status === 'in_progress')) ||
        (tab === 'completed' && task.status === 'completed');

      if (!matchesTab) {
        return false;
      }

      if (!query) {
        return true;
      }

      return (
        task.title.toLowerCase().includes(query) ||
        (task.description ?? '').toLowerCase().includes(query) ||
        (task.task_category_name ?? '').toLowerCase().includes(query)
      );
    });
  });

  ngOnInit(): void {
    this.load();
  }

  protected setTab(tab: CustomerTab): void {
    this.activeTab.set(tab);
  }

  protected statusClass(status: TaskStatus): string {
    if (status === 'new') return 'badge-pending';
    if (status === 'assigned' || status === 'in_progress') return 'badge-active';
    if (status === 'completed') return 'badge-open';
    return 'badge-rejected';
  }

  protected assignmentsFor(taskId: number): TaskAssignment[] {
    return this.assignments().filter((row) => row.task_id === taskId);
  }

  protected formatDate(value: string): string {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return 'недавно';
    }
    return new Intl.DateTimeFormat('ru-RU', {
      day: 'numeric',
      month: 'long',
    }).format(date);
  }

  protected initials(name: string, id: number): string {
    const source = name?.trim();
    if (!source) {
      return `#${id}`;
    }
    return source
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('');
  }

  protected selectActor(taskId: number, actorId: number): void {
    this.actionPending.set(true);
    this.tasksApi.selectActor(taskId, actorId).subscribe({
      next: () => {
        this.actionPending.set(false);
        this.load();
      },
      error: (message: string) => {
        this.error.set(message);
        this.actionPending.set(false);
      },
    });
  }

  protected setStatus(taskId: number, status: Extract<TaskStatus, 'in_progress' | 'completed'>): void {
    this.actionPending.set(true);
    this.tasksApi.update({ id: taskId, status }).subscribe({
      next: () => {
        this.actionPending.set(false);
        this.load();
      },
      error: (message: string) => {
        this.error.set(message);
        this.actionPending.set(false);
      },
    });
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.tasksApi.published().subscribe({
      next: (view) => {
        this.published.set(view.tasks);
        this.assignments.set(view.assignments);
        this.loading.set(false);
      },
      error: (message: string) => {
        this.error.set(message);
        this.loading.set(false);
      },
    });
  }
}
