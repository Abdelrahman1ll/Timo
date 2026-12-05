import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class SnoozeDto {
  /** Defaults to the user's snooze preference. */
  @IsOptional() @IsInt() @Min(1) @Max(1440) minutes?: number;
}
