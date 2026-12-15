import { Task, TaskAssignment } from '../../services/task-service';

export type PortfolioBucket = 'completed' | 'customerDeclined' | 'executorDeclined';

const ACTOR_ACCEPTED = 1;
const ACTOR_DECLINED = 2;
const ACTOR_CANCELED = 4;

export function isLiveAssignment(
  task: Task,
  assignment: TaskAssignment,
  userId: number | null,
): boolean {
  if (assignment.actor_status !== ACTOR_ACCEPTED) {
    return false;
  }
  if (task.status === 'completed' || task.status === 'canceled') {
    return false;
  }
  if (
    (task.status === 'in_progress' || task.status === 'assigned') &&
    task.actor_id != null &&
    userId != null &&
    task.actor_id !== userId
  ) {
    return false;
  }
  return true;
}

export function portfolioBucket(
  task: Task,
  assignment: TaskAssignment,
  userId: number | null,
): PortfolioBucket | null {
  if (assignment.actor_status === ACTOR_DECLINED) {
    return 'executorDeclined';
  }

  if (assignment.actor_status === ACTOR_CANCELED || task.status === 'canceled') {
    return 'customerDeclined';
  }

  if (
    (task.status === 'in_progress' || task.status === 'completed') &&
    task.actor_id != null &&
    userId != null &&
    task.actor_id !== userId
  ) {
    return 'customerDeclined';
  }

  if (task.status === 'completed' && task.actor_id === userId) {
    return 'completed';
  }

  return null;
}

export function portfolioLabel(
  task: Task,
  assignment: TaskAssignment,
  userId: number | null,
): string {
  const bucket = portfolioBucket(task, assignment, userId);
  if (bucket === 'executorDeclined') {
    return 'Отказ исполнителя';
  }
  if (bucket === 'completed') {
    return 'Выполнен';
  }
  if (
    (task.status === 'in_progress' || task.status === 'completed') &&
    task.actor_id != null &&
    userId != null &&
    task.actor_id !== userId
  ) {
    return 'Выбран другой исполнитель';
  }
  if (task.status === 'canceled') {
    return 'Заказ отменён';
  }
  return 'Отказ заказчика';
}
