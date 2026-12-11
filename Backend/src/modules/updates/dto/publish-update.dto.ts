import { Type } from 'class-transformer';
import { IsIn, IsInt, IsJSON, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

/** The text fields sent beside the files of `scripts/publish-update.js`. */
export class PublishUpdateDto {
  @IsIn(['android', 'ios'])
  platform!: 'android' | 'ios';

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  runtimeVersion!: string;

  /** The public app config, as JSON. */
  @IsJSON()
  expoClient!: string;

  /** `[{ "key": "...", "ext": "png" }]` as JSON; each key is the file name of an uploaded asset. */
  @IsJSON()
  assets!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  message?: string;

  /** Minutes between one new phone and the next; 0 sends to all at once; absent lets the server choose. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1440)
  everyMinutes?: number;
}
