import { IsOptional, IsUUID } from 'class-validator';
import { IsLocalDate } from '../../../common/validators';
import { HabitFieldsDto } from './habit-fields.dto';

export class CreateHabitDto extends HabitFieldsDto {
  @IsOptional() @IsUUID() id?: string;
  @IsLocalDate() startDate!: string;
}
