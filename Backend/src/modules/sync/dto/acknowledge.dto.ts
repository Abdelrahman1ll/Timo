import { IsInt, IsUUID, Min } from 'class-validator';

export class AcknowledgeDto {
  @IsUUID() deviceId!: string;
  @IsInt() @Min(1) version!: number;
}
