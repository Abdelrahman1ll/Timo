import { IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { IsHexColor6 } from '../../../common/validators';

export class CategoryDto {
  @IsOptional() @IsUUID() id?: string;
  @IsString() @IsNotEmpty() @MaxLength(60) name!: string;
  @IsOptional() @IsHexColor6() color?: string;
}
