import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subject, debounceTime, forkJoin, skip } from 'rxjs';
import { DASHBOARD_TEXT } from '../dashboard-text';
import { DashboardStateService } from '../../../services/dashboard-state-service';
import {
  TaskCategory,
  TaskCategoryService,
} from '../../../services/task-category-service';
import {
  TASK_STATUS_LABEL,
  Task,
  TaskAssignment,
  TaskQueryOptions,
  TaskService,
} from '../../../services/task-service';

type SortOption = 'created_at:desc' | 'price:asc' | 'price:desc';
type BudgetPreset = 'any' | 'under10k' | '10kTo50k' | '50kTo100k' | 'over100k' | 'custom';

@Component({
  selector: 'app-executor-board',
  imports: [RouterLink, FormsModule, DatePipe, DecimalPipe],
  standalone: true,
  templateUrl: './executor-board.html',
  styleUrl: './executor-board.css',
})
export class ExecutorBoardComponent implements OnInit {
  private readonly tasksApi = inject(TaskService);
  private readonly categoriesApi = inject(TaskCategoryService);
  protected readonly state = inject(DashboardStateService);
  private readonly customPriceChanged$ = new Subject<void>();

  protected readonly text = DASHBOARD_TEXT.executorBoard;
  protected readonly statusLabel = TASK_STATUS_LABEL;
  protected readonly assignments = signal<TaskAssignment[]>([]);
  protected readonly feed = signal<Task[]>([]);
  protected readonly categories = signal<TaskCategory[]>([]);
  protected readonly loading = signal(true);
  protected readonly feedLoading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly categoriesError = signal<string | null>(null);

  protected readonly selectedCategoryIds = signal<number[]>([]);
  protected readonly budgetPreset = signal<BudgetPreset>('any');
  protected priceMin = '';
  protected priceMax = '';
  protected sortKey: SortOption = 'created_at:desc';

  protected readonly budgetOptions: ReadonlyArray<{ id: BudgetPreset; label: string }> = [
    { id: 'any', label: this.text.filters.budgetAny },
    { id: 'under10k', label: this.text.filters.budgetUnder10k },
    { id: '10kTo50k', label: this.text.filters.budget10kTo50k },
    { id: '50kTo100k', label: this.text.filters.budget50kTo100k },
    { id: 'over100k', label: this.text.filters.budgetOver100k },
    { id: 'custom', label: this.text.filters.budgetCustom },
  ];

  protected readonly appliedTaskIds = computed(
    () => new Set(this.assignments().map((row) => row.task_id)),
  );

  protected readonly hasActiveFilters = computed(
    () =>
      this.selectedCategoryIds().length > 0 ||
      this.budgetPreset() !== 'any' ||
      this.state.catalogSearch().length > 0,
  );

  constructor() {
    toObservable(this.state.catalogSearch)
      .pipe(skip(1), takeUntilDestroyed())
      .subscribe(() => {
        if (!this.loading()) {
          this.loadFeed();
        }
      });

    this.customPriceChanged$
      .pipe(debounceTime(350), takeUntilDestroyed())
      .subscribe(() => {
        if (!this.loading()) {
          this.loadFeed();
        }
      });
  }

  ngOnInit(): void {
    this.load();
    this.loadCategories();
  }

  protected selectAllCategories(): void {
    if (this.selectedCategoryIds().length === 0) {
      return;
    }
    this.selectedCategoryIds.set([]);
    this.loadFeed();
  }

  protected toggleCategory(categoryId: number): void {
    const current = this.selectedCategoryIds();
    const next = current.includes(categoryId)
      ? current.filter((id) => id !== categoryId)
      : [...current, categoryId];
    this.selectedCategoryIds.set(next);
    this.loadFeed();
  }

  protected isCategorySelected(categoryId: number): boolean {
    return this.selectedCategoryIds().includes(categoryId);
  }

  protected selectBudget(preset: BudgetPreset): void {
    if (this.budgetPreset() === preset) {
      return;
    }
    this.budgetPreset.set(preset);
    if (preset !== 'custom') {
      this.priceMin = '';
      this.priceMax = '';
    }
    this.loadFeed();
  }

  protected onCustomPriceInput(): void {
    this.customPriceChanged$.next();
  }

  protected onSortChange(): void {
    this.loadFeed();
  }

  protected resetFilters(): void {
    this.selectedCategoryIds.set([]);
    this.budgetPreset.set('any');
    this.priceMin = '';
    this.priceMax = '';
    this.sortKey = 'created_at:desc';
    if (this.state.catalogSearch()) {
      this.state.setCatalogSearch('');
    } else {
      this.loadFeed();
    }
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
        this.loading.set(false);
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

  private buildQuery(): TaskQueryOptions {
    const filters: string[] = [];

    const categoryIds = this.selectedCategoryIds();
    if (categoryIds.length === 1) {
      filters.push(`category_id:eq:${categoryIds[0]}`);
    } else if (categoryIds.length > 1) {
      filters.push(`category_id:in:${categoryIds.join(',')}`);
    }

    switch (this.budgetPreset()) {
      case 'under10k':
        filters.push('price:lte:10000');
        break;
      case '10kTo50k':
        filters.push('price:gte:10000', 'price:lte:50000');
        break;
      case '50kTo100k':
        filters.push('price:gte:50000', 'price:lte:100000');
        break;
      case 'over100k':
        filters.push('price:gte:100000');
        break;
      case 'custom': {
        const min = String(this.priceMin ?? '').trim();
        const max = String(this.priceMax ?? '').trim();
        if (min) filters.push(`price:gte:${min}`);
        if (max) filters.push(`price:lte:${max}`);
        break;
      }
      case 'any':
        break;
    }

    const search = this.state.catalogSearch().trim();
    if (search) {
      filters.push(`search:contains:${search}`);
    }

    return {
      filters,
      sorts: [this.sortKey],
    };
  }
}
