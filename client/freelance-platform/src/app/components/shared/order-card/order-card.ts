import { Component, input, output } from '@angular/core';
import { DeadlinePickerComponent } from '../deadline-picker/deadline-picker';
import { TaskCategory } from '../../../services/task-category-service';
import { Task } from '../../../services/task-service';

export interface OrderDraft {
  title: string;
  description: string;
  price: number;
  task_category_id: number;
  deadline: string | null;
}

@Component({
  selector: 'app-order-card',
  standalone: true,
  imports: [DeadlinePickerComponent],
  templateUrl: './order-card.html',
  styleUrl: './order-card.css',
})
export class OrderCardComponent {
  readonly mode = input<'view' | 'create'>('view');
  readonly draft = input<OrderDraft | null>(null);
  readonly task = input<Task | null>(null);
  readonly categories = input<TaskCategory[]>([]);
  readonly publisherName = input('');
  readonly draftChange = output<OrderDraft>();

  protected update(field: keyof OrderDraft, value: unknown): void {
    const current = this.draft();
    if (!current) return;
    this.draftChange.emit({ ...current, [field]: value });
  }

  protected categoryName(): string {
    if (this.mode() === 'view') return this.task()?.task_category_name || 'Заказ';
    return this.categories().find((category) => category.id === this.draft()?.task_category_id)?.name || 'Категория';
  }

  protected formatDeadline(value: string | null): string {
    if (!value) return 'Срок не указан';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Срок не указан';
    return new Intl.DateTimeFormat('ru-RU', {
      day: 'numeric', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    }).format(date);
  }

  protected relativeDeadline(value: string | null): string {
    if (!value) return '';
    const diff = new Date(value).getTime() - Date.now();
    if (diff < 0) return 'Просрочен';
    const hours = Math.ceil(diff / 3600000);
    if (hours < 24) return `осталось ${hours} ч`;
    const days = Math.ceil(hours / 24);
    return `осталось ${days} дн`;
  }

  protected deadlineUrgent(value: string | null): boolean {
    if (!value) return false;
    const diff = new Date(value).getTime() - Date.now();
    return diff >= 0 && diff <= 72 * 3600000;
  }

  protected deadlineOverdue(value: string | null): boolean {
    return !!value && new Date(value).getTime() < Date.now();
  }
}
