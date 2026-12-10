import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { DASHBOARD_TEXT } from '../dashboard-text';
import {
  PortfolioBucket,
  portfolioBucket,
  portfolioLabel,
} from '../executor-assignment';
import { DashboardStateService } from '../../../services/dashboard-state-service';
import {
  TASK_STATUS_LABEL,
  Task,
  TaskAssignment,
  TaskService,
} from '../../../services/task-service';

interface PortfolioCard {
  task: Task;
  assignment: TaskAssignment;
  label: string;
}

@Component({
  selector: 'app-executor-portfolio',
  imports: [RouterLink],
  standalone: true,
  templateUrl: './executor-portfolio.html',
  styleUrl: './executor-portfolio.css',
})
export class ExecutorPortfolioComponent implements OnInit {
  private readonly tasksApi = inject(TaskService);
  private readonly state = inject(DashboardStateService);

  protected readonly text = DASHBOARD_TEXT.executorPortfolio;
  protected readonly statusLabel = TASK_STATUS_LABEL;
  protected readonly assignments = signal<TaskAssignment[]>([]);
  protected readonly assignmentTasks = signal<Task[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly sections = computed(() => {
    const userId = this.state.user()?.id ?? null;
    const tasksById = new Map(this.assignmentTasks().map((task) => [task.id, task]));
    const buckets: Record<PortfolioBucket, PortfolioCard[]> = {
      completed: [],
      customerDeclined: [],
      executorDeclined: [],
    };

    for (const assignment of this.assignments()) {
      const task = tasksById.get(assignment.task_id);
      if (!task) {
        continue;
      }
      const bucket = portfolioBucket(task, assignment, userId);
      if (!bucket) {
        continue;
      }
      buckets[bucket].push({
        task,
        assignment,
        label: portfolioLabel(task, assignment, userId),
      });
    }

    const byNewest = (left: PortfolioCard, right: PortfolioCard) =>
      Date.parse(right.task.updated_at) - Date.parse(left.task.updated_at);

    return {
      completed: buckets.completed.sort(byNewest),
      customerDeclined: buckets.customerDeclined.sort(byNewest),
      executorDeclined: buckets.executorDeclined.sort(byNewest),
    };
  });

  ngOnInit(): void {
    this.load();
  }

  protected backToFeed(): void {
    this.state.setExecutorView('feed');
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.tasksApi.myAssignments().subscribe({
      next: (assignments) => {
        this.assignments.set(assignments);
        if (assignments.length === 0) {
          this.assignmentTasks.set([]);
          this.loading.set(false);
          return;
        }
        forkJoin(
          assignments.map((assignment) => this.tasksApi.getTask(assignment.task_id)),
        ).subscribe({
          next: (tasks) => {
            this.assignmentTasks.set(tasks);
            this.loading.set(false);
          },
          error: (message: string) => {
            this.error.set(message);
            this.loading.set(false);
          },
        });
      },
      error: (message: string) => {
        this.error.set(message);
        this.loading.set(false);
      },
    });
  }
}
