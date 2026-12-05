import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsInt, IsOptional, Max, Min, registerDecorator, ValidateNested } from 'class-validator';
import { IsLocalTime, IsWeekdays } from '../../../common/validators';

export function IsDayOverrides() {
  return (target: object, propertyName: string) =>
    registerDecorator({
      name: 'isDayOverrides',
      target: target.constructor,
      propertyName,
      validator: {
        validate: (value: unknown) =>
          typeof value === 'object' &&
          value !== null &&
          !Array.isArray(value) &&
          Object.entries(value).every(
            ([day, minutes]) => /^[1-7]$/.test(day) && Number.isInteger(minutes) && minutes >= 0 && minutes <= 1440,
          ),
        defaultMessage: () => `${propertyName} must map weekdays 1-7 to minutes 0-1440`,
      },
    });
}

export class BlockWindowDto {
  @IsWeekdays() days!: number[];
  @IsLocalTime() start!: string;
  /** An end earlier than the start runs past midnight. */
  @IsLocalTime() end!: string;
}

export class UpdateLimitDto {
  @IsOptional() @IsInt() @Min(0) @Max(1440) dailyMinutes?: number | null;
  @IsOptional() @IsDayOverrides() dayOverrides?: Record<string, number> | null;
  @IsOptional() @IsArray() @ArrayMaxSize(10) @ValidateNested({ each: true }) @Type(() => BlockWindowDto)
  blockWindows?: BlockWindowDto[] | null;
  @IsOptional() @IsBoolean() allowExceptions?: boolean;
  @IsOptional() @IsInt() @Min(1) @Max(60) exceptionMinutes?: number;
  @IsOptional() @IsInt() @Min(0) @Max(20) maxExceptionsPerDay?: number;
  @IsOptional() @IsBoolean() isEnabled?: boolean;
}
