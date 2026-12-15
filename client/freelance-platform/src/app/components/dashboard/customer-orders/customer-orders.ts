import { Component, inject, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CreateOrderComponent } from '../create-order/create-order';
import { DASHBOARD_TEXT } from '../dashboard-text';
import {
  ACTOR_STATUS_LABEL,
  TASK_STATUS_LABEL,
  Task,
  TaskAssignment,
  TaskService,
  TaskStatus,
} from '../../../services/task-service';

@Component({
  selector: 'app-customer-orders',
  imports: [RouterLink, CreateOrderComponent],
  standalone: true,
  templateUrl: './customer-orders.html',
  styleUrl: './customer-orders.css',
})
export class CustomerOrdersComponent implements OnInit {
  private readonly tasksApi = inject(TaskService);

  protected readonly text = DASHBOARD_TEXT.customerOrders;
  protected readonly statusLabel = TASK_STATUS_LABEL;
  protected readonly actorStatusLabel = ACTOR_STATUS_LABEL;
  protected readonly published = signal<Task[]>([]);
  protected readonly assignments = signal<TaskAssignment[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly actionPending = signal(false);

  ngOnInit(): void {
    if (isPlatformBrowser(inject(PLATFORM_ID))) this.load();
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

  protected formatDeadline(value: string): string {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? 'Срок не указан'
      : new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(date);
  }

  protected relativeDeadline(value: string): string {
    const diff = new Date(value).getTime() - Date.now();
    if (diff < 0) return 'Просрочен';
    const hours = Math.ceil(diff / 3600000);
    return hours < 24 ? `осталось ${hours} ч` : `осталось ${Math.ceil(hours / 24)} дн`;
  }

  protected deadlineUrgent(value: string): boolean {
    const diff = new Date(value).getTime() - Date.now();
    return diff >= 0 && diff <= 72 * 3600000;
  }

  protected deadlineOverdue(value: string): boolean {
    return new Date(value).getTime() < Date.now();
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

  protected cancelActor(taskId: number, actorId: number): void {
    this.actionPending.set(true);
    this.tasksApi.cancelActor(taskId, actorId).subscribe({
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

  protected cancelTask(taskId: number): void {
    this.actionPending.set(true);
    this.tasksApi.cancelTask(taskId).subscribe({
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

  protected canCancel(task: Task): boolean {
    return task.status === 'new' || task.status === 'assigned';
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
