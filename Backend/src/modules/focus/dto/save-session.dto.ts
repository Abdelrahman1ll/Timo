import { ArrayMaxSize, IsArray, IsDateString, IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { IsLocalDate } from '../../../common/validators';
import { FocusStatus } from '../../focus/entities/focus-session.entity';

export class SaveSessionDto {
  @IsInt() @Min(1) @Max(480) plannedMinutes!: number;
  @IsOptional() @IsInt() @Min(0) @Max(120) breakMinutes?: number;
  @IsOptional() @IsInt() @Min(0) @Max(28_800) actualSeconds?: number;
  @IsEnum(FocusStatus) status!: FocusStatus;
  @IsDateString() startedAt!: string;
  @IsOptional() @IsDateString() endedAt?: string;
  @IsLocalDate() localDate!: string;
  @IsOptional() @IsString() @MaxLength(120) label?: string;
  @IsOptional() @IsUUID() taskId?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(200) @IsString({ each: true }) @MaxLength(255, { each: true })
  blockedApps?: string[];
}
