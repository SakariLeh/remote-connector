import { Component, OnInit, computed, inject, PLATFORM_ID, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { DASHBOARD_TEXT } from '../dashboard-text';
import { DashboardStateService } from '../../../services/dashboard-state-service';
import { TaskCategory, TaskCategoryService } from '../../../services/task-category-service';
import {
  ACTOR_STATUS_LABEL,
  TASK_STATUS_LABEL,
  Task,
  TaskAssignment,
  TaskService,
} from '../../../services/task-service';
import { isLiveAssignment } from '../executor-assignment';

type BudgetFilter = 'all' | 'under100' | 'over100';

interface AppliedTaskCard {
  task: Task;
  assignment: TaskAssignment;
}

@Component({
  selector: 'app-executor-board',
  imports: [RouterLink, FormsModule],
  standalone: true,
  templateUrl: './executor-board.html',
  styleUrl: './executor-board.css',
})
export class ExecutorBoardComponent implements OnInit {
  private readonly tasksApi = inject(TaskService);
  private readonly categoriesApi = inject(TaskCategoryService);
  private readonly state = inject(DashboardStateService);

  protected readonly text = DASHBOARD_TEXT.executorBoard;
  protected readonly statusLabel = TASK_STATUS_LABEL;
  protected readonly actorStatusLabel = ACTOR_STATUS_LABEL;
  protected readonly assignments = signal<TaskAssignment[]>([]);
  protected readonly assignmentTasks = signal<Task[]>([]);
  protected readonly feed = signal<Task[]>([]);
  protected readonly selectedCategoryId = signal<number | null>(null);
  protected readonly budgetFilter = signal<BudgetFilter>('all');
  protected readonly searchQuery = signal(this.state.catalogSearch());

  private readonly myAssignmentTaskIds = computed(
    () => new Set(this.assignmentTasks().map((task) => task.id)),
  );

  protected readonly openFeed = computed(() => {
    const assigned = this.myAssignmentTaskIds();
    return this.feed().filter((task) => !assigned.has(task.id));
  });

  protected readonly categoryCounts = computed(() => {
    const counts = new Map<number, number>();
    for (const task of this.openFeed()) {
      counts.set(task.task_category_id, (counts.get(task.task_category_id) ?? 0) + 1);
    }
    return counts;
  });

  protected readonly taskCards = computed(() => {
    const assignmentTasks = this.assignmentTasks();
    const tasksById = new Map(assignmentTasks.map((task) => [task.id, task]));
    const userId = this.state.user()?.id ?? null;

    const applied: AppliedTaskCard[] = this.assignments()
      .flatMap((assignment) => {
        const task = tasksById.get(assignment.task_id);
        return task ? [{ task, assignment }] : [];
      })
      .filter(({ task, assignment }) => isLiveAssignment(task, assignment, userId))
      .filter(({ task }) => this.matchesFilters(task))
      .sort((left, right) => this.compareTasks(left.task, right.task));

    return {
      applied,
      available: this.openFeed()
        .filter((task) => this.matchesFilters(task))
        .sort((left, right) => this.compareTasks(left, right)),
    };
  });

  protected readonly categories = signal<TaskCategory[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly categoriesError = signal<string | null>(null);

  ngOnInit(): void {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    this.load();
    this.loadCategories();
  }

  protected selectCategory(categoryId: number | null): void {
    this.selectedCategoryId.set(categoryId);
  }

  protected selectBudget(filter: BudgetFilter): void {
    this.budgetFilter.set(filter);
  }

  protected onSearchInput(value: string): void {
    this.searchQuery.set(value);
    this.state.setCatalogSearch(value);
  }

  protected clearSearch(): void {
    this.searchQuery.set('');
    this.state.setCatalogSearch('');
  }

  protected openPortfolio(): void {
    this.state.setExecutorView('portfolio');
  }

  protected categoryCount(categoryId: number): number {
    return this.categoryCounts().get(categoryId) ?? 0;
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);
    forkJoin({
      assignments: this.tasksApi.myAssignments(),
      feed: this.tasksApi.filtered({ sorts: ['created_at:desc'] }),
    }).subscribe({
      next: ({ assignments, feed }) => {
        this.assignments.set(assignments);
        this.feed.set(feed);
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

  private loadCategories(): void {
    this.categoriesApi.getCategories().subscribe({
      next: (categories) => {
        this.categories.set(categories);
        this.categoriesError.set(null);
      },
      error: (message: string) => {
        this.categoriesError.set(message);
      },
    });
  }

  private matchesFilters(task: Task): boolean {
    const categoryId = this.selectedCategoryId();
    if (categoryId != null && task.task_category_id !== categoryId) {
      return false;
    }

    const budget = this.budgetFilter();
    if (budget === 'under100' && task.price >= 100_000) {
      return false;
    }
    if (budget === 'over100' && task.price < 100_000) {
      return false;
    }

    const search = this.searchQuery().trim().toLocaleLowerCase();
    return (
      !search ||
      [task.title, task.description, task.task_category_name]
        .join(' ')
        .toLocaleLowerCase()
        .includes(search)
    );
  }

  private compareTasks(left: Task, right: Task): number {
    return Date.parse(right.created_at) - Date.parse(left.created_at);
  }
}
