import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { Platform } from '../../devices/entities/device.entity';

export class DeviceInfoDto {
  @IsString() @MinLength(8) @MaxLength(100) installationId!: string;
  @IsString() @MaxLength(100) name!: string;
  @IsEnum(Platform) platform!: Platform;
  @IsOptional() @IsString() @MaxLength(50) osVersion?: string;
  @IsOptional() @IsString() @MaxLength(50) appVersion?: string;
}
