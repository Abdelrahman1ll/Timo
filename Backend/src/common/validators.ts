import { applyDecorators } from '@nestjs/common';
import { ArrayMaxSize, ArrayUnique, IsArray, IsInt, Matches, Max, Min, registerDecorator } from 'class-validator';
import { isRealDate, isValidTimezone, TIME_PATTERN } from './time';

export function IsLocalDate() {
  return (target: object, propertyName: string) =>
    registerDecorator({
      name: 'isLocalDate',
      target: target.constructor,
      propertyName,
      validator: {
        validate: (value: unknown) => typeof value === 'string' && isRealDate(value),
        defaultMessage: () => `${propertyName} must be a date formatted YYYY-MM-DD`,
      },
    });
}

export function IsTimezone() {
  return (target: object, propertyName: string) =>
    registerDecorator({
      name: 'isTimezone',
      target: target.constructor,
      propertyName,
      validator: {
        validate: (value: unknown) => typeof value === 'string' && isValidTimezone(value),
        defaultMessage: () => `${propertyName} must be an IANA timezone`,
      },
    });
}

export const IsLocalTime = () => Matches(TIME_PATTERN, { message: '$property must be a time formatted HH:mm' });

export const IsHexColor6 = () => Matches(/^#[0-9a-fA-F]{6}$/, { message: '$property must be a #RRGGBB color' });

export const IsWeekdays = () =>
  applyDecorators(
    IsArray(),
    ArrayMaxSize(7),
    ArrayUnique(),
    IsInt({ each: true }),
    Min(1, { each: true }),
    Max(7, { each: true }),
  );
