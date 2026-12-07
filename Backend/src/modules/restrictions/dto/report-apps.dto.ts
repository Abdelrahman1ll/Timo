import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength, NotEquals, ValidateNested } from 'class-validator';
import { WHOLE_PHONE } from '../entities/parental-rule.entity';

export class ChildAppDto {
  @IsString() @IsNotEmpty() @MaxLength(255) @NotEquals(WHOLE_PHONE) appIdentifier!: string;
  @IsString() @IsNotEmpty() @MaxLength(120) displayName!: string;
  @IsOptional() @IsString() @MaxLength(60) category?: string;
  @IsOptional() @IsBoolean() isSystem?: boolean;
}

export class ReportAppsDto {
  @IsArray() @ArrayMaxSize(500) @ValidateNested({ each: true }) @Type(() => ChildAppDto)
  apps!: ChildAppDto[];
}
