import { IsDateString, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { IsLocalDate } from '../../../common/validators';

export class CreateExceptionDto {
  @IsUUID() clientId!: string;
  @IsDateString() grantedAt!: string;
  @IsLocalDate() localDate!: string;
  @IsOptional() @IsString() @MaxLength(200) reason?: string;
}
