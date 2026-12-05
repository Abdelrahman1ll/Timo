import { IsInt, Max, Min } from 'class-validator';

export class ReceivedDto {
  /** Index of the ring the phone got. */
  @IsInt() @Min(0) @Max(1000) send!: number;
}
