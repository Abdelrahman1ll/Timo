import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDefined, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, ValidateIf, ValidateNested } from 'class-validator';

export class IceCandidateDto {
  @ApiProperty()
  @IsString()
  @MaxLength(1000)
  candidate!: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  sdpMid?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(64)
  sdpMLineIndex?: number | null;
}

export class SignalDto {
  @ApiProperty({ enum: ['offer', 'answer', 'candidate'] })
  @IsIn(['offer', 'answer', 'candidate'])
  type!: 'offer' | 'answer' | 'candidate';

  @ApiPropertyOptional({ description: 'Session description of an offer or answer' })
  @ValidateIf((signal: SignalDto) => signal.type !== 'candidate')
  @IsString()
  @MaxLength(30_000)
  sdp?: string;

  @ApiPropertyOptional({ type: IceCandidateDto })
  @ValidateIf((signal: SignalDto) => signal.type === 'candidate')
  @IsDefined()
  @ValidateNested()
  @Type(() => IceCandidateDto)
  candidate?: IceCandidateDto;
}
