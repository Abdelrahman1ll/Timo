import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, ValidateNested } from 'class-validator';
import { UpsertApplicationDto } from './upsert-application.dto';

export class BulkApplicationsDto {
  @IsArray() @ArrayMaxSize(200) @ValidateNested({ each: true }) @Type(() => UpsertApplicationDto)
  items!: UpsertApplicationDto[];
}
