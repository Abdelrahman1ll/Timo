import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { LimitScope } from '../../app-limits/entities/app-limit.entity';
import { UpdateLimitDto } from './update-limit.dto';

export class CreateLimitDto extends UpdateLimitDto {
  @IsOptional() @IsUUID() id?: string;
  @IsEnum(LimitScope) scope!: LimitScope;
  @IsOptional() @IsUUID() applicationId?: string;
  @IsOptional() @IsUUID() groupId?: string;
}
