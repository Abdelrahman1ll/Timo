import { IsISO8601, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

export class CreateAlarmDto {
  @IsString() @IsNotEmpty() @MaxLength(120) title!: string;
  @IsOptional() @IsString() @MaxLength(500) message?: string | null;
  /** A task assigned to this child, whose details the alarm shows. */
  @IsOptional() @IsUUID() taskId?: string | null;
  /** Omit to ring now. */
  @IsOptional() @IsISO8601() fireAt?: string;
  /** Ring again this often while the task stays open. */
  @IsOptional() @IsInt() @Min(5) @Max(1440) repeatMinutes?: number | null;
  /** How many times to ring again. */
  @IsOptional() @IsInt() @Min(1) @Max(10) repeats?: number;
}
