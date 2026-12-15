import { Component, inject, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { OrderCardComponent } from '../components/shared/order-card/order-card';
import { AuthService } from '../services/auth-service';
import { DashboardStateService } from '../services/dashboard-state-service';
import {
  ACTOR_STATUS_LABEL,
  TASK_STATUS_LABEL,
  Task,
  TaskAssignment,
  TaskService,
  TaskStatus,
} from '../services/task-service';

@Component({
  selector: 'app-task',
  imports: [RouterLink, OrderCardComponent],
  standalone: true,
  templateUrl: './task-component.html',
  styleUrl: './task-component.css',
})
export class TaskComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly tasksApi = inject(TaskService);
  private readonly dashboardState = inject(DashboardStateService);
  private readonly params = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });

  protected readonly auth = inject(AuthService);
  protected readonly statusLabel = TASK_STATUS_LABEL;
  protected readonly actorStatusLabel = ACTOR_STATUS_LABEL;
  protected readonly task = signal<Task | null>(null);
  protected readonly assignments = signal<TaskAssignment[]>([]);
  protected readonly mine = signal<TaskAssignment | null>(null);
  protected readonly loading = signal(true);
  protected readonly notFound = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly pending = signal(false);

  ngOnInit(): void {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) {
      this.loading.set(false);
      return;
    }
    const id = this.taskId();
    if (id == null) {
      this.notFound.set(true);
      this.loading.set(false);
      return;
    }
    this.load(id);
  }

  protected backToCatalog(event: Event): void {
    event.preventDefault();
    const user = this.auth.user();
    const task = this.task();
    if (user && task && user.id === task.publisher_id) {
      this.dashboardState.setRole('customer');
    } else {
      this.dashboardState.setRole('executor');
      this.dashboardState.setExecutorView('feed');
    }
    void this.router.navigate(['/dashboard']);
  }

  protected isPublisher(task: Task): boolean {
    return this.auth.user()?.id === task.publisher_id;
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

  protected subscribe(taskId: number): void {
    this.run(this.tasksApi.subscribe(taskId), taskId);
  }

  protected decline(taskId: number): void {
    this.run(this.tasksApi.decline(taskId), taskId);
  }

  protected selectActor(taskId: number, actorId: number): void {
    this.run(this.tasksApi.selectActor(taskId, actorId), taskId);
  }

  protected cancelActor(taskId: number, actorId: number): void {
    this.run(this.tasksApi.cancelActor(taskId, actorId), taskId);
  }

  protected cancelTask(taskId: number): void {
    this.run(this.tasksApi.cancelTask(taskId), taskId);
  }

  protected rateActor(taskId: number, rating: number): void {
    this.run(this.tasksApi.rateActor(taskId, rating), taskId);
  }

  protected setStatus(taskId: number, status: TaskStatus): void {
    this.run(this.tasksApi.update({ id: taskId, status }), taskId);
  }

  private taskId(): number | null {
    const rawId = this.params().get('id');
    const id = rawId ? Number(rawId) : NaN;
    return Number.isFinite(id) && id > 0 ? id : null;
  }

  private run(request: Observable<unknown>, taskId: number): void {
    this.pending.set(true);
    this.actionError.set(null);
    request.subscribe({
      next: () => {
        this.pending.set(false);
        this.load(taskId);
      },
      error: (message: string) => {
        this.actionError.set(message);
        this.pending.set(false);
      },
    });
  }

  private load(id: number): void {
    this.tasksApi.getTask(id).subscribe({
      next: (task) => {
        this.task.set(task);
        this.loading.set(false);
        this.loadSide(task);
      },
      error: (message: string) => {
        this.loading.set(false);
        if (/not found/i.test(message)) {
          this.notFound.set(true);
          return;
        }
        this.error.set(message || 'Не удалось загрузить заказ');
      },
    });
  }

  private loadSide(task: Task): void {
    const user = this.auth.user();
    if (!user) {
      this.assignments.set([]);
      this.mine.set(null);
      return;
    }
    if (user.id === task.publisher_id) {
      this.mine.set(null);
      this.tasksApi.published(task.id).subscribe({
        next: (view) => this.assignments.set(view.assignments),
        error: (message: string) => this.actionError.set(message),
      });
      return;
    }
    this.assignments.set([]);
    this.tasksApi.myAssignments(task.id).subscribe({
      next: (rows) => this.mine.set(rows[0] ?? null),
      error: (message: string) => this.actionError.set(message),
    });
  }
}
