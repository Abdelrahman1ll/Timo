import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { Facing, LiveKind } from '../helpers/live-session';

export class StartSessionDto {
  @ApiProperty({ enum: Object.values(LiveKind) })
  @IsIn(Object.values(LiveKind))
  kind!: LiveKind;

  @ApiPropertyOptional({ enum: Object.values(Facing), description: 'Which camera, for a CAMERA session' })
  @IsOptional()
  @IsIn(Object.values(Facing))
  facing?: Facing;
}
