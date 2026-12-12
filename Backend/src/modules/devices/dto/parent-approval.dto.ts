import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

/** A supervised child sends their parent's password with steps that would take them out of their limits. */
export class ParentApprovalDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(128) parentPassword?: string;
}
