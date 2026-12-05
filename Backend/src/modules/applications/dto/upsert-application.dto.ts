import { IsBoolean, IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { Platform } from '../../devices/entities/device.entity';

export class UpsertApplicationDto {
  /** Used only when the record is created. */
  @IsOptional() @IsUUID() id?: string;
  @IsEnum(Platform) platform!: Platform;
  @IsString() @IsNotEmpty() @MaxLength(255) appIdentifier!: string;
  @IsString() @IsNotEmpty() @MaxLength(120) displayName!: string;
  @IsOptional() @IsString() @MaxLength(60) category?: string;
  @IsOptional() @IsBoolean() isControlled?: boolean;
  @IsOptional() @IsBoolean() blockInFocus?: boolean;
  @IsOptional() @IsUUID() groupId?: string | null;
  @IsOptional() @IsUUID() deviceId?: string | null;
}
