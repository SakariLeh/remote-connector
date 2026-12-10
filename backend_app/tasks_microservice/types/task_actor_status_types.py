from enum import IntEnum


class TaskActorStatusTypes(IntEnum):
    ACCEPTED = 1
    DECLINED = 2
    COMPLETED = 3
    CANCELED = 4
