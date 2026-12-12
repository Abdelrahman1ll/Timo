import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { DEVICE_ATTEMPTS } from '../helpers/messages';

export class HeartbeatDto {
  @IsUUID() deviceId!: string;
  @IsString() @MaxLength(100) token!: string;
  /** The phone saw the child start removing Timo or switching off its protection. */
  @IsOptional() @IsIn(DEVICE_ATTEMPTS) attempt?: (typeof DEVICE_ATTEMPTS)[number];
}
