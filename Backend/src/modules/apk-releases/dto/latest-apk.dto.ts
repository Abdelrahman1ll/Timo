import { Type } from 'class-transformer';
import { IsInt, IsString, MaxLength, Min, MinLength } from 'class-validator';

/** What a phone says about itself when it asks for a newer APK. */
export class LatestApkDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  versionCode!: number;

  @IsString()
  @MinLength(8)
  @MaxLength(64)
  clientId!: string;
}
