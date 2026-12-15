import os
from datetime import datetime, timedelta, timezone

from backend_app.shared.querying import FilterClause, FilterLogic, SortClause
from backend_app.tasks_microservice.DTO import TaskCreateDTO, TaskRequestDTO, TaskResponseDTO
from backend_app.tasks_microservice.entities import TaskEntity
from backend_app.tasks_microservice.repositories import TaskRepository
from backend_app.tasks_microservice.types import TaskStatusTypes


class TaskService:
    _MIN_LEAD = timedelta(hours=float(os.getenv("TASK_DEADLINE_MIN_LEAD_HOURS", "1")))
    _MAX_LEAD = timedelta(days=365 * int(os.getenv("TASK_DEADLINE_MAX_YEARS", "5")))

    def __init__(self, task_repository: TaskRepository):
        self.task_repo = task_repository

    @classmethod
    def validate_deadline(cls, deadline: datetime | None) -> datetime | None:
        if deadline is None:
            return None
        if deadline.tzinfo is None:
            deadline = deadline.replace(tzinfo=timezone.utc)
        deadline_utc = deadline.astimezone(timezone.utc)
        now = datetime.now(timezone.utc)
        if deadline_utc < now + cls._MIN_LEAD:
            raise ValueError("Срок исполнения должен быть не раньше чем через 1 час")
        if deadline_utc > now + cls._MAX_LEAD:
            raise ValueError("Срок исполнения не может быть позже чем через 5 лет")
        return deadline_utc

    async def create_task(self, dto: TaskCreateDTO, publisher_id: int) -> TaskResponseDTO:
        if not await self.task_repo.user_exists(publisher_id):
            raise ValueError("Publisher user not found")

        now = datetime.now(timezone.utc).replace(tzinfo=None)
        deadline = self.validate_deadline(dto.deadline)
        if deadline is not None:
            deadline = deadline.replace(tzinfo=None)
        task = TaskEntity(
            publisher_id=publisher_id,
            actor_id=None,
            title=dto.title,
            category_id=dto.task_category_id,
            description=dto.description,
            status=TaskStatusTypes.NEW,
            price=dto.price,
            deadline=deadline,
            created_at=now,
            updated_at=now,
        )
        return await self.task_repo.create_task(task)

    async def get_task_by_id(self, task_id: int) -> TaskResponseDTO | None:
        return await self.task_repo.get_task_by_id(task_id)

    async def get_all_tasks(self) -> list[TaskResponseDTO]:
        return list(await self.task_repo.get_all_tasks())

    async def get_unassigned_tasks(self) -> list[TaskResponseDTO]:
        return list(await self.task_repo.get_unassigned_tasks())

    async def query_open_tasks(
        self,
        *,
        exclude_publisher_id: int,
        clauses: list[FilterClause],
        logic: FilterLogic,
        sorts: list[SortClause],
    ) -> list[TaskResponseDTO]:
        return list(
            await self.task_repo.query_open_tasks(
                exclude_publisher_id=exclude_publisher_id,
                clauses=clauses,
                logic=logic,
                sorts=sorts,
            )
        )

    async def update_task(
        self, dto: TaskRequestDTO, publisher_id: int
    ) -> TaskResponseDTO:
        existing = await self.task_repo.get_task_entity_by_id(dto.id)
        if not existing:
            raise ValueError("Task not found")
        if existing.publisher_id != publisher_id:
            raise ValueError("Only publisher can update task")
        if existing.status in (TaskStatusTypes.CANCELED, TaskStatusTypes.COMPLETED):
            raise ValueError("A canceled or completed task cannot be changed")
        if dto.status == TaskStatusTypes.CANCELED:
            raise ValueError("Use the task cancellation action")
        if (
            existing.status == TaskStatusTypes.IN_PROGRESS
            and dto.status not in (None, TaskStatusTypes.IN_PROGRESS, TaskStatusTypes.COMPLETED)
        ):
            raise ValueError("An in-progress task cannot return to an earlier status")

        if dto.title is not None:
            existing.title = dto.title
        if dto.description is not None:
            existing.description = dto.description
        if dto.task_category_id is not None:
            existing.category_id = dto.task_category_id
        if dto.price is not None:
            existing.price = dto.price
        if dto.deadline is not None:
            existing.deadline = self.validate_deadline(dto.deadline)
        if dto.status is not None:
            existing.status = dto.status
        if dto.actor_id is not None:
            if not await self.task_repo.user_exists(dto.actor_id):
                raise ValueError("Actor user not found")
            existing.actor_id = dto.actor_id

        existing.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)

        updated = await self.task_repo.update_task(existing)
        if not updated:
            raise ValueError("Task not found")
        return updated

    async def cancel_task(self, task_id: int, publisher_id: int) -> TaskResponseDTO:
        task = await self.task_repo.get_task_entity_by_id(task_id)
        if not task:
            raise ValueError("Task not found")
        if task.publisher_id != publisher_id:
            raise ValueError("Only publisher can cancel task")
        if task.status in (
            TaskStatusTypes.IN_PROGRESS,
            TaskStatusTypes.COMPLETED,
            TaskStatusTypes.CANCELED,
        ):
            raise ValueError("Task can only be canceled before work starts")

        task.status = TaskStatusTypes.CANCELED
        task.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
        updated = await self.task_repo.update_task(task)
        if not updated:
            raise ValueError("Task not found")
        return updated

    async def delete_task(self, task_id: int) -> bool:
        return await self.task_repo.delete_task(task_id)
