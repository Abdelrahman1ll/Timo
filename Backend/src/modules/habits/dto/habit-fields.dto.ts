import { ArrayNotEmpty, IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { IsHexColor6, IsLocalTime, IsWeekdays } from '../../../common/validators';
import { HabitFrequency } from '../../habits/entities/habit.entity';

export class HabitFieldsDto {
  @IsString() @IsNotEmpty() @MaxLength(80) title!: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string | null;
  @IsOptional() @IsHexColor6() color?: string;
  @IsOptional() @IsEnum(HabitFrequency) frequency?: HabitFrequency;
  @IsOptional() @IsWeekdays() @ArrayNotEmpty() days?: number[];
  @IsOptional() @IsInt() @Min(1) @Max(100) targetCount?: number;
  @IsOptional() @IsLocalTime() reminderTime?: string | null;
}
