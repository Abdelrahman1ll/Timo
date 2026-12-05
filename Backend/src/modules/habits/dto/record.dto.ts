import { IsInt, Max, Min } from 'class-validator';

export class RecordDto {
  /** The day's total repetitions; 0 clears the day. */
  @IsInt() @Min(0) @Max(1000) count!: number;
}
