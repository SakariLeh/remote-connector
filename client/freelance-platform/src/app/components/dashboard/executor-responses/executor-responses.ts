import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DASHBOARD_TEXT } from '../dashboard-text';
import {
  ACTOR_STATUS_LABEL,
  TaskAssignment,
  TaskService,
} from '../../../services/task-service';

type ResponseTab = 'all' | 1 | 2 | 3;

@Component({
  selector: 'app-executor-responses',
  imports: [RouterLink],
  standalone: true,
  templateUrl: './executor-responses.html',
  styleUrl: './executor-responses.css',
})
export class ExecutorResponsesComponent implements OnInit {
  private readonly tasksApi = inject(TaskService);

  protected readonly text = DASHBOARD_TEXT.executorResponses;
  protected readonly actorStatusLabel = ACTOR_STATUS_LABEL;
  protected readonly assignments = signal<TaskAssignment[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly activeTab = signal<ResponseTab>('all');

  protected readonly countAccepted = computed(
    () => this.assignments().filter((row) => row.actor_status === 1).length,
  );
  protected readonly countDeclined = computed(
    () => this.assignments().filter((row) => row.actor_status === 2).length,
  );
  protected readonly countCompleted = computed(
    () => this.assignments().filter((row) => row.actor_status === 3).length,
  );

  protected readonly filtered = computed(() => {
    const tab = this.activeTab();
    const list = this.assignments();
    return tab === 'all' ? list : list.filter((row) => row.actor_status === tab);
  });

  ngOnInit(): void {
    this.load();
  }

  protected setTab(tab: ResponseTab): void {
    this.activeTab.set(tab);
  }

  protected statusClass(status: number): string {
    if (status === 1) return 'badge-pending';
    if (status === 3) return 'badge-open';
    return 'badge-rejected';
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.tasksApi.myAssignments().subscribe({
      next: (assignments) => {
        this.assignments.set(assignments);
        this.loading.set(false);
      },
      error: (message: string) => {
        this.error.set(message);
        this.loading.set(false);
      },
    });
  }
}
