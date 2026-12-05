import { IsOptional, IsUUID } from 'class-validator';
import { RangeQueryDto } from '../../../common/range.dto';

export class UsageQueryDto extends RangeQueryDto {
  @IsOptional() @IsUUID() deviceId?: string;
}
