import { IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';

export class CreateApkReleaseDto {
  @IsInt()
  @Min(1)
  @Max(2_100_000_000)
  versionCode!: number;

  @IsString()
  @MaxLength(40)
  versionName!: string;

  @IsInt()
  @Min(1)
  @Max(300 * 1024 * 1024)
  size!: number;

  @Matches(/^[0-9a-f]{64}$/)
  sha256!: string;

  /** How many pieces the file will be uploaded in. */
  @IsInt()
  @Min(1)
  @Max(1000)
  chunks!: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  message?: string;

  /** Minutes between one new phone and the next; 0 sends to all at once; absent lets the server choose. */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1440)
  everyMinutes?: number;
}
