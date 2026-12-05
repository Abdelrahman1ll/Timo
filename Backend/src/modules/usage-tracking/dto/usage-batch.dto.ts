import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { IsLocalDate } from '../../../common/validators';

export class UsageRecordDto {
  @IsString() @IsNotEmpty() @MaxLength(255) appIdentifier!: string;
  @IsString() @IsNotEmpty() @MaxLength(120) appName!: string;
  @IsLocalDate() localDate!: string;
  @IsInt() @Min(0) @Max(90_000) durationSec!: number;
  @IsOptional() @IsInt() @Min(0) @Max(10_000) launchCount?: number;
}

export class UsageBatchDto {
  @IsUUID() deviceId!: string;

  @IsArray() @ArrayMaxSize(1000) @ValidateNested({ each: true }) @Type(() => UsageRecordDto)
  records!: UsageRecordDto[];
}
