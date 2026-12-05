import { IsBoolean, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class UpdateApplicationDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(120) displayName?: string;
  @IsOptional() @IsBoolean() isControlled?: boolean;
  @IsOptional() @IsBoolean() blockInFocus?: boolean;
  @IsOptional() @IsUUID() groupId?: string | null;
}
