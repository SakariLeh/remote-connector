import { Component, HostListener, inject, OnInit, output, PLATFORM_ID, signal } from '@angular/core';
import { isPlatformBrowser, KeyValuePipe } from '@angular/common';
import { Router } from '@angular/router';
import { DASHBOARD_TEXT } from '../dashboard-text';
import { TaskCategory, TaskCategoryService } from '../../../services/task-category-service';
import { Task, TaskDraft, TaskService } from '../../../services/task-service';
import { AuthService } from '../../../services/auth-service';
import { OrderCardComponent, OrderDraft } from '../../shared/order-card/order-card';

@Component({
  selector: 'app-create-order',
  imports: [KeyValuePipe, OrderCardComponent],
  standalone: true,
  templateUrl: './create-order.html',
  styleUrl: './create-order.css',
})
export class CreateOrderComponent implements OnInit {
  private readonly tasksApi = inject(TaskService);
  private readonly categoriesApi = inject(TaskCategoryService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  readonly created = output<Task>();

  protected readonly text = DASHBOARD_TEXT.createOrder;
  protected readonly open = signal(false);
  protected readonly pending = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly categories = signal<TaskCategory[]>([]);
  protected readonly categoriesError = signal<string | null>(null);
  protected readonly draft = signal<OrderDraft>(this.loadDraft());
  protected readonly dirty = signal(false);
  protected readonly fieldErrors = signal<Record<string, string>>({});
  protected readonly publisherName = signal('');

  ngOnInit(): void {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    const user = this.auth.user();
    this.publisherName.set(user?.name || user?.email || '');
    this.categoriesApi.getCategories().subscribe({
      next: (categories) => this.categories.set(categories),
      error: (message: string) => this.categoriesError.set(message),
    });
  }

  protected toggle(): void {
    this.open.update((value) => !value);
    this.error.set(null);
  }

  protected updateDraft(draft: OrderDraft): void {
    this.draft.set(draft);
    this.dirty.set(true);
  }

  protected submit(): void {
    if (this.pending()) return;
    const errors = this.validate();
    this.fieldErrors.set(errors);
    if (Object.keys(errors).length > 0) return;

    const draft: TaskDraft = { ...this.draft() };
    if (draft.deadline) {
      draft.deadline = new Date(draft.deadline).toISOString();
    }
    this.pending.set(true);
    this.error.set(null);
    this.tasksApi.create(draft).subscribe({
      next: (task) => {
        this.pending.set(false);
        this.dirty.set(false);
        if (typeof localStorage !== 'undefined') localStorage.removeItem(this.draftKey);
        this.open.set(false);
        this.created.emit(task);
        void this.router.navigate(['/tasks', task.id]);
      },
      error: (message: string) => {
        this.error.set(message);
        this.pending.set(false);
      },
    });
  }

  protected saveDraft(): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(this.draftKey, JSON.stringify(this.draft()));
    }
    this.dirty.set(false);
  }

  protected cancel(): void {
    if (this.dirty() && !window.confirm('У вас есть несохранённые изменения. Отменить создание заказа?')) return;
    if (typeof localStorage !== 'undefined') localStorage.removeItem(this.draftKey);
    this.draft.set(this.emptyDraft());
    this.fieldErrors.set({});
    this.dirty.set(false);
    this.open.set(false);
  }

  @HostListener('window:beforeunload', ['$event'])
  protected beforeUnload(event: BeforeUnloadEvent): void {
    if (this.dirty()) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  private readonly draftKey = 'remote-connector-order-draft';

  private emptyDraft(): OrderDraft {
    return { title: '', description: '', price: 0, task_category_id: 0, deadline: null };
  }

  private loadDraft(): OrderDraft {
    try {
      const saved = typeof localStorage === 'undefined' ? null : localStorage.getItem(this.draftKey);
      if (saved) return { ...this.emptyDraft(), ...JSON.parse(saved) } as OrderDraft;
    } catch {}
    return this.emptyDraft();
  }

  private validate(): Record<string, string> {
    const current = this.draft();
    const errors: Record<string, string> = {};
    if (!current.title.trim()) errors['title'] = 'Введите название заказа';
    if (!current.description.trim()) errors['description'] = 'Введите описание заказа';
    if (current.price < 1) errors['price'] = 'Бюджет должен быть больше нуля';
    if (current.task_category_id < 1) errors['category'] = 'Выберите категорию';
    if (current.deadline) {
      const deadline = new Date(current.deadline);
      if (deadline.getTime() < Date.now() + 60 * 60 * 1000) errors['deadline'] = 'Срок должен быть не раньше чем через час';
      if (deadline.getTime() > Date.now() + 5 * 365 * 24 * 60 * 60 * 1000) errors['deadline'] = 'Срок не может быть позже чем через 5 лет';
    }
    return errors;
  }
}
