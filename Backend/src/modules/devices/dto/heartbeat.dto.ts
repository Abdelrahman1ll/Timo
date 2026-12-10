import { IsString, IsUUID, MaxLength } from 'class-validator';

export class HeartbeatDto {
  @IsUUID() deviceId!: string;
  @IsString() @MaxLength(100) token!: string;
}
