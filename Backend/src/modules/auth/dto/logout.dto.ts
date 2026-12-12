import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { RefreshDto } from './refresh.dto';

/** A supervised child signs out of their phone only with their parent's password. */
export class LogoutDto extends RefreshDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(128) parentPassword?: string;
}
