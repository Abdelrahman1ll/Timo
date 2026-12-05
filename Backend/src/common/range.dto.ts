import { BadRequestException } from '@nestjs/common';
import { IsLocalDate } from './validators';
import { diffDays } from './time';

export class DateQueryDto {
  @IsLocalDate()
  date!: string;
}

export class RangeQueryDto {
  @IsLocalDate()
  from!: string;

  @IsLocalDate()
  to!: string;
}

export function assertRange({ from, to }: RangeQueryDto, maxDays = 366) {
  const span = diffDays(from, to);
  if (span < 0) throw new BadRequestException('"to" must not be before "from"');
  if (span >= maxDays) throw new BadRequestException(`Range is limited to ${maxDays} days`);
}
