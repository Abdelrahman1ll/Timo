import { ArrayNotEmpty, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { IsLocalTime, IsWeekdays } from '../../../common/validators';

export class RoutineItemDto {
  @IsOptional() @IsUUID() id?: string;
  @IsString() @IsNotEmpty() @MaxLength(120) title!: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string | null;
  @IsLocalTime() startTime!: string;
  @IsOptional() @IsLocalTime() endTime?: string | null;
  @IsOptional() @IsWeekdays() @ArrayNotEmpty() days?: number[];
  @IsOptional() @IsInt() @Min(0) @Max(1440) reminderOffset?: number | null;
}
