import { Type } from 'class-transformer';
import { IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { Role } from '../../../common/auth';
import { IsTimezone } from '../../../common/validators';
import { DeviceInfoDto } from '../../devices/dto/device-info.dto';
import { NormalizeEmail } from './normalize-email';

export class RegisterDto {
  @NormalizeEmail() @IsEmail() @MaxLength(254) email!: string;
  @IsString() @MinLength(8) @MaxLength(128) password!: string;
  @IsString() @IsNotEmpty() @MaxLength(80) name!: string;
  @IsOptional() @IsIn(['PARENT', 'CHILD']) role?: Role;
  @IsOptional() @IsTimezone() timezone?: string;
  @IsOptional() @ValidateNested() @Type(() => DeviceInfoDto) device?: DeviceInfoDto;
}
