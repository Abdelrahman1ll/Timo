import { IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateDeviceDto {
  @IsOptional() @IsString() @MaxLength(100) name?: string;
  @IsOptional() @IsString() @MaxLength(50) osVersion?: string;
  @IsOptional() @IsString() @MaxLength(50) appVersion?: string;
  /** FCM registration token (Android) or APNs device token (iOS). */
  @IsOptional() @IsString() @MaxLength(4096) pushToken?: string | null;
  @IsOptional() @IsObject() capabilities?: Record<string, boolean>;
}
