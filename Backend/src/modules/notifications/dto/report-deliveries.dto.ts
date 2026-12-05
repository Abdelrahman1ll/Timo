import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsEnum, IsObject, IsOptional, IsString, IsUUID, MaxLength, ValidateNested } from 'class-validator';
import { DeliveryStatus } from '../../notifications/entities/notification-delivery.entity';
import { NotificationType } from '../../notifications/entities/notification.entity';

export class LocalNotificationDto {
  @IsEnum(NotificationType) type!: NotificationType;
  @IsString() @MaxLength(200) title!: string;
  @IsString() @MaxLength(1000) body!: string;
  @IsString() @MaxLength(200) dedupeKey!: string;
  @IsEnum(DeliveryStatus) status!: DeliveryStatus;
  @IsOptional() @IsObject() data?: Record<string, string>;
}

export class ReportDeliveriesDto {
  @IsUUID() deviceId!: string;

  @IsArray() @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => LocalNotificationDto)
  items!: LocalNotificationDto[];
}
