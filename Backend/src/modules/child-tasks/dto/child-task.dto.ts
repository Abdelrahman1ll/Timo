import { PartialType, PickType, OmitType } from '@nestjs/swagger';
import { IsLocalDate } from '../../../common/validators';
import { CreateTaskDto } from '../../tasks/dto/create-task.dto';

const FIELDS = ['id', 'title', 'description', 'dueDate', 'startTime', 'dueTime', 'priority', 'recurrence', 'recurrenceDays', 'recurrenceEnd', 'reminders'] as const;

/** What a parent sets on a task for a child. It always has a due date. */
export class CreateChildTaskDto extends PickType(CreateTaskDto, FIELDS) {
  @IsLocalDate() date!: string;
}

export class UpdateChildTaskDto extends PartialType(OmitType(CreateChildTaskDto, ['id'] as const)) {}
