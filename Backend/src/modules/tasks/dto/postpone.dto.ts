import { IsOptional, IsUUID } from 'class-validator';
import { IsLocalDate, IsLocalTime } from '../../../common/validators';

export class PostponeDto {
  /** Stable client ID makes retries safe after an unknown network outcome. */
  @IsOptional() @IsUUID() id?: string;
  @IsLocalDate() date!: string;
  @IsOptional() @IsLocalTime() startTime?: string;
  @IsOptional() @IsLocalTime() dueTime?: string;
  @IsOptional() @IsLocalDate() occurrenceDate?: string;
}
