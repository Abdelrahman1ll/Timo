import { IsEmail, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { NormalizeEmail } from './normalize-email';

export class ResetPasswordDto {
  @NormalizeEmail() @IsEmail() @MaxLength(254) email!: string;
  @IsString() @Matches(/^\d{6}$/, { message: 'code must be 6 digits' }) code!: string;
  @IsString() @MinLength(8) @MaxLength(128) password!: string;
}
