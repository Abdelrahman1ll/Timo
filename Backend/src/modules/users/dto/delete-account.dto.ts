import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class DeleteAccountDto {
  /** The account's own password. A supervised child gives their parent's password instead. */
  @IsOptional() @IsString() @MaxLength(128) password?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(128) parentPassword?: string;
}
