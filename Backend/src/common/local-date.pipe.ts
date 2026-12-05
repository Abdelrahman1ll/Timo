import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { isRealDate } from './time';

@Injectable()
export class LocalDatePipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!isRealDate(value)) throw new BadRequestException('Date must be formatted YYYY-MM-DD');
    return value;
  }
}
