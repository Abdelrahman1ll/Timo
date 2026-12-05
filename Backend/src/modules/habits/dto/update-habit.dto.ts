import { PartialType } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';
import { HabitFieldsDto } from './habit-fields.dto';

export class UpdateHabitDto extends PartialType(HabitFieldsDto) {
  @IsOptional() @IsBoolean() archived?: boolean;
}
