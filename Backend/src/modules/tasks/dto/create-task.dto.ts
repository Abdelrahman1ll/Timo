import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { IsLocalDate, IsLocalTime, IsWeekdays } from '../../../common/validators';
import { RecurrenceType, TaskPriority } from '../../tasks/entities/task.entity';

export class ReminderInputDto {
  @IsInt() @Min(0) @Max(40_320) offsetMinutes!: number;
  @IsOptional() @IsBoolean() isAlarm?: boolean;
}

export class CreateTaskDto {
  /** Supplied by clients that create tasks offline, making retries idempotent. */
  @IsOptional() @IsUUID() id?: string;
  @IsString() @IsNotEmpty() @MaxLength(200) title!: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string | null;
  @IsOptional() @IsString() @MaxLength(5000) notes?: string | null;
  @IsOptional() @IsLocalDate() date?: string | null;
  @IsOptional() @IsLocalDate() dueDate?: string | null;
  @IsOptional() @IsLocalTime() startTime?: string | null;
  @IsOptional() @IsLocalTime() dueTime?: string | null;
  @IsOptional() @IsEnum(TaskPriority) priority?: TaskPriority;
  @IsOptional() @IsUUID() categoryId?: string | null;
  /** Makes this task wait for another: it has no time until that one is done. */
  @IsOptional() @IsUUID() afterTaskId?: string | null;
  @IsOptional() @IsEnum(RecurrenceType) recurrence?: RecurrenceType;
  @IsOptional() @IsWeekdays() recurrenceDays?: number[];
  @IsOptional() @IsLocalDate() recurrenceEnd?: string | null;
  @IsOptional() @IsArray() @ArrayMaxSize(10) @ValidateNested({ each: true }) @Type(() => ReminderInputDto)
  reminders?: ReminderInputDto[];
}
