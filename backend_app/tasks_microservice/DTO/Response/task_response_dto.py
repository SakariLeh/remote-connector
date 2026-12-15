import datetime

from pydantic import BaseModel, ConfigDict

from backend_app.tasks_microservice.types import TaskStatusTypes


class TaskResponseDTO(BaseModel):
    id: int
    publisher_id: int
    actor_id: int | None
    task_category_id: int
    task_category_name: str
    title: str
    description: str
    status: TaskStatusTypes
    price: int
    deadline: datetime.datetime | None = None
    created_at: datetime.datetime
    updated_at: datetime.datetime
    publisher_name: str = ""

    model_config = ConfigDict(from_attributes=True)
