import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';

export class SnapshotQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) since?: number;
}
