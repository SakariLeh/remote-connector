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
  TaskQueryOptions,
  TaskService,
} from '../../../services/task-service';

type SortOption = 'created_at:desc' | 'price:asc' | 'price:desc';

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
  private readonly filterRevision = signal(0);
  protected readonly taskCards = computed(() => {
    this.filterRevision();
    const assignmentTasks = this.assignmentTasks();
    const assignedIds = new Set(assignmentTasks.map((task) => task.id));
    const tasksById = new Map(assignmentTasks.map((task) => [task.id, task]));
    const applied: AppliedTaskCard[] = this.assignments()
      .flatMap((assignment) => {
        const task = tasksById.get(assignment.task_id);
        return task ? [{ task, assignment }] : [];
      })
      .filter(({ task }) => this.matchesFilters(task))
      .sort((left, right) => this.compareTasks(left.task, right.task));
    return {
      applied,
      available: this.feed().filter((task) => !assignedIds.has(task.id)),
    };
  });
  protected readonly categories = signal<TaskCategory[]>([]);
  protected readonly loading = signal(true);
  protected readonly feedLoading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly categoriesError = signal<string | null>(null);

  protected selectedCategoryIds: number[] = [];
  protected priceMin = '';
  protected priceMax = '';
  protected searchQuery = this.state.catalogSearch();
  protected sortKey: SortOption = 'created_at:desc';

  ngOnInit(): void {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    this.load();
    this.loadCategories();
  }

  protected toggleCategory(categoryId: number, checked: boolean): void {
    if (checked) {
      if (!this.selectedCategoryIds.includes(categoryId)) {
        this.selectedCategoryIds = [...this.selectedCategoryIds, categoryId];
      }
      return;
    }
    this.selectedCategoryIds = this.selectedCategoryIds.filter((id) => id !== categoryId);
  }

  protected isCategorySelected(categoryId: number): boolean {
    return this.selectedCategoryIds.includes(categoryId);
  }

  protected applyFilters(): void {
    this.state.setCatalogSearch(this.searchQuery);
    this.filterRevision.update((revision) => revision + 1);
    this.loadFeed();
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);
    forkJoin({
      assignments: this.tasksApi.myAssignments(),
      feed: this.tasksApi.filtered(this.buildQuery()),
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

  private loadFeed(): void {
    this.feedLoading.set(true);
    this.error.set(null);
    this.tasksApi.filtered(this.buildQuery()).subscribe({
      next: (feed) => {
        this.feed.set(feed);
        this.feedLoading.set(false);
      },
      error: (message: string) => {
        this.error.set(message);
        this.feedLoading.set(false);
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
    if (
      this.selectedCategoryIds.length > 0 &&
      !this.selectedCategoryIds.includes(task.task_category_id)
    ) {
      return false;
    }

    const min = this.priceMin.trim();
    const max = this.priceMax.trim();
    if (min && task.price < Number(min)) {
      return false;
    }
    if (max && task.price > Number(max)) {
      return false;
    }

    const search = this.searchQuery.trim().toLocaleLowerCase();
    return (
      !search ||
      [task.title, task.description, task.task_category_name]
        .join(' ')
        .toLocaleLowerCase()
        .includes(search)
    );
  }

  private compareTasks(left: Task, right: Task): number {
    if (this.sortKey === 'price:asc') {
      return left.price - right.price;
    }
    if (this.sortKey === 'price:desc') {
      return right.price - left.price;
    }
    return Date.parse(right.created_at) - Date.parse(left.created_at);
  }

  private buildQuery(): TaskQueryOptions {
    const filters: string[] = [];
    const categoryIds = this.selectedCategoryIds;
    if (categoryIds.length === 1) {
      filters.push(`category_id:eq:${categoryIds[0]}`);
    } else if (categoryIds.length > 1) {
      filters.push(`category_id:in:${categoryIds.join(',')}`);
    }

    const min = String(this.priceMin ?? '').trim();
    const max = String(this.priceMax ?? '').trim();
    if (min) {
      filters.push(`price:gte:${min}`);
    }
    if (max) {
      filters.push(`price:lte:${max}`);
    }

    const search = this.searchQuery.trim();
    if (search) {
      filters.push(`search:contains:${search}`);
    }

    return {
      logic: 'and',
      filters,
      sorts: [this.sortKey],
    };
  }
}
