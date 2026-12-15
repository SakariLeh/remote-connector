import { Component, HostListener, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

type PickerLevel = 'day' | 'month' | 'year' | 'decade';

@Component({
  selector: 'app-deadline-picker',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './deadline-picker.html',
  styleUrl: './deadline-picker.css',
})
export class DeadlinePickerComponent {
  protected readonly Math = Math;
  readonly value = input<string | null>(null);
  readonly valueChange = output<string | null>();

  protected readonly open = signal(false);
  protected readonly level = signal<PickerLevel>('day');
  protected readonly cursor = signal(new Date());
  protected readonly manual = signal('');

  readonly monthNames = [
    'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
    'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
  ];
  readonly weekdayNames = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

  protected get timezoneLabel(): string {
    const offset = -new Date().getTimezoneOffset();
    const sign = offset >= 0 ? '+' : '-';
    return `UTC${sign}${Math.floor(Math.abs(offset) / 60).toString().padStart(2, '0')}`;
  }

  protected get displayValue(): string {
    if (!this.value()) return '';
    const date = new Date(this.value()!);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('ru-RU', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    }).format(date);
  }

  protected get selectedDate(): Date {
    const value = this.value();
    return value ? new Date(value) : this.cursor();
  }

  protected get hours(): number[] {
    const date = this.selectedDate;
    const today = new Date();
    const end = date.toDateString() === today.toDateString() ? 24 : 24;
    return Array.from({ length: end }, (_, hour) => hour);
  }

  protected get minutes(): number[] {
    return Array.from({ length: 12 }, (_, index) => index * 5);
  }

  protected get dayCells(): (Date | null)[] {
    const cursor = this.cursor();
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const first = new Date(year, month, 1);
    const mondayOffset = (first.getDay() + 6) % 7;
    const days = new Date(year, month + 1, 0).getDate();
    const cells: (Date | null)[] = Array(mondayOffset).fill(null);
    for (let day = 1; day <= days; day++) cells.push(new Date(year, month, day));
    while (cells.length < 42) cells.push(null);
    return cells;
  }

  protected get yearGrid(): number[] {
    const cursorYear = this.cursor().getFullYear();
    const start = Math.floor(cursorYear / 10) * 10;
    return Array.from({ length: 12 }, (_, index) => start - 1 + index);
  }

  protected get decadeGrid(): number[] {
    const cursorYear = this.cursor().getFullYear();
    const start = Math.floor(cursorYear / 100) * 100;
    return Array.from({ length: 12 }, (_, index) => start + index * 10);
  }

  protected toggle(): void {
    this.open.update((value) => !value);
    if (this.open()) {
      const current = this.value() ? new Date(this.value()!) : new Date();
      this.cursor.set(current);
      this.level.set('day');
      this.manual.set(this.value() ? this.displayValue : '');
    }
  }

  @HostListener('document:keydown.escape')
  protected closeOnEscape(): void {
    this.open.set(false);
  }

  protected headerClick(): void {
    if (this.level() === 'day') this.level.set('month');
    else if (this.level() === 'month') this.level.set('year');
    else if (this.level() === 'year') this.level.set('decade');
  }

  protected moveMonth(delta: number): void {
    const cursor = this.cursor();
    this.cursor.set(new Date(cursor.getFullYear(), cursor.getMonth() + delta, 1));
  }

  protected selectDay(day: Date): void {
    if (this.isPastDay(day)) return;
    const selected = this.selectedDate;
    const next = new Date(day);
    next.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
    if (next.getTime() < this.minimumDate().getTime()) {
      const minimum = this.minimumDate();
      next.setHours(minimum.getHours(), minimum.getMinutes(), 0, 0);
    }
    this.valueChange.emit(next.toISOString());
  }

  protected selectMonth(month: number): void {
    const cursor = this.cursor();
    this.cursor.set(new Date(cursor.getFullYear(), month, 1));
    this.level.set('day');
  }

  protected selectYear(year: number): void {
    const cursor = this.cursor();
    this.cursor.set(new Date(year, cursor.getMonth(), 1));
    this.level.set('month');
  }

  protected selectDecade(decade: number): void {
    this.cursor.set(new Date(decade, 0, 1));
    this.level.set('year');
  }

  protected setHour(hour: number): void {
    const next = new Date(this.selectedDate);
    next.setHours(hour, next.getMinutes(), 0, 0);
    if (next.getTime() >= this.minimumDate().getTime() && next.getTime() <= this.maximumDate().getTime()) {
      this.valueChange.emit(next.toISOString());
    }
  }

  protected setMinute(minute: number): void {
    const next = new Date(this.selectedDate);
    next.setMinutes(minute, 0, 0);
    if (next.getTime() >= this.minimumDate().getTime() && next.getTime() <= this.maximumDate().getTime()) {
      this.valueChange.emit(next.toISOString());
    }
  }

  protected hourDisabled(hour: number): boolean {
    const next = new Date(this.selectedDate);
    next.setHours(hour, this.selectedDate.getMinutes(), 0, 0);
    return next.getTime() < this.minimumDate().getTime() || next.getTime() > this.maximumDate().getTime();
  }

  protected minuteDisabled(minute: number): boolean {
    const next = new Date(this.selectedDate);
    next.setMinutes(minute, 0, 0);
    return next.getTime() < this.minimumDate().getTime() || next.getTime() > this.maximumDate().getTime();
  }

  protected isPastDay(day: Date): boolean {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return day.getTime() < today.getTime();
  }

  protected today(): void {
    const next = this.minimumDate();
    next.setMinutes(Math.ceil(next.getMinutes() / 5) * 5, 0, 0);
    this.valueChange.emit(next.toISOString());
  }

  protected clear(): void {
    this.valueChange.emit(null);
  }

  protected done(): void {
    this.open.set(false);
  }

  protected parseManual(): void {
    const match = /^(\d{2})\.(\d{2})\.(\d{4})\s+(\d{2}):(\d{2})$/.exec(this.manual().trim());
    if (!match) return;
    const [, dd, mm, yyyy, hh, mi] = match;
    const next = new Date(+yyyy, +mm - 1, +dd, +hh, +mi, 0, 0);
    if (
      next.getFullYear() === +yyyy && next.getMonth() === +mm - 1 && next.getDate() === +dd &&
      next.getTime() >= this.minimumDate().getTime() && next.getTime() <= this.maximumDate().getTime()
    ) {
      this.valueChange.emit(next.toISOString());
    }
  }

  private minimumDate(): Date {
    return new Date(Date.now() + 60 * 60 * 1000);
  }

  private maximumDate(): Date {
    const now = new Date();
    return new Date(now.getFullYear() + 5, now.getMonth(), now.getDate(), now.getHours(), now.getMinutes());
  }
}
