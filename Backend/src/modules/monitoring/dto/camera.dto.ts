import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { Facing } from '../helpers/live-session';

export class CameraDto {
  @ApiProperty({ enum: Object.values(Facing) })
  @IsIn(Object.values(Facing))
  facing!: Facing;
}
