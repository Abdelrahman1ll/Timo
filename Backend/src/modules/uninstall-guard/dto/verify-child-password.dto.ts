import { IsIn, IsOptional } from 'class-validator';
import { PHONE_APPROVALS } from '../../devices/helpers/messages';
import { VerifyPasswordDto } from './verify-password.dto';

/** The parent's password typed on the child's phone, and what it is meant to allow. */
export class VerifyChildPasswordDto extends VerifyPasswordDto {
  @IsOptional() @IsIn(PHONE_APPROVALS) action?: (typeof PHONE_APPROVALS)[number];
}
