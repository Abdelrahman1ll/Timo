import { IsOptional } from 'class-validator';
import { IsLocalDate } from '../../../common/validators';

export class OccurrenceDto {
  /** Required for recurring tasks: which occurrence is meant. */
  @IsOptional() @IsLocalDate() date?: string;
}
