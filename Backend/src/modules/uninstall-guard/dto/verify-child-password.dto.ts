import { IsIn, IsOptional } from 'class-validator';
import { DEVICE_ATTEMPTS } from '../../devices/helpers/messages';
import { VerifyPasswordDto } from './verify-password.dto';

/** The parent's password typed on the child's phone, and what it is meant to allow. */
export class VerifyChildPasswordDto extends VerifyPasswordDto {
  @IsOptional() @IsIn(DEVICE_ATTEMPTS) action?: (typeof DEVICE_ATTEMPTS)[number];
}
