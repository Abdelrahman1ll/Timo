import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { BlockWindowDto, IsDayOverrides } from '../../app-limits/dto/update-limit.dto';

/** The whole rule: whatever is left out is switched off. */
export class SetRuleDto {
  /** A package name from the child's app list, or "*" for the whole phone. */
  @IsString() @IsNotEmpty() @MaxLength(255) appIdentifier!: string;
  @IsOptional() @IsBoolean() blocked?: boolean;
  @IsOptional() @IsInt() @Min(0) @Max(1440) dailyMinutes?: number | null;
  @IsOptional() @IsDayOverrides() dayOverrides?: Record<string, number> | null;
  @IsOptional() @IsArray() @ArrayMaxSize(10) @ValidateNested({ each: true }) @Type(() => BlockWindowDto)
  blockWindows?: BlockWindowDto[] | null;
  @IsOptional() @IsBoolean() allowExceptions?: boolean;
  @IsOptional() @IsInt() @Min(1) @Max(60) exceptionMinutes?: number;
  @IsOptional() @IsInt() @Min(1) @Max(20) maxExceptionsPerDay?: number;
}
