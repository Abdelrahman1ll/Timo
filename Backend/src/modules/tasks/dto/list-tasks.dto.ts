import { IsEnum, IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { IsLocalDate } from '../../../common/validators';
import { TaskPriority } from '../../tasks/entities/task.entity';

export class ListTasksDto {
  @IsOptional() @IsLocalDate() from?: string;
  @IsOptional() @IsLocalDate() to?: string;
  @IsOptional() @IsIn(['all', 'open', 'done']) status?: 'all' | 'open' | 'done';
  @IsOptional() @IsEnum(TaskPriority) priority?: TaskPriority;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional() @IsString() @MaxLength(100) search?: string;
}
