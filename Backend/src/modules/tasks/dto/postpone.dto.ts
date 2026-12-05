import { IsOptional } from 'class-validator';
import { IsLocalDate, IsLocalTime } from '../../../common/validators';

export class PostponeDto {
  @IsLocalDate() date!: string;
  @IsOptional() @IsLocalTime() startTime?: string;
  @IsOptional() @IsLocalTime() dueTime?: string;
  @IsOptional() @IsLocalDate() occurrenceDate?: string;
}
