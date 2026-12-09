import { IsString, Matches } from 'class-validator';

export class ConsumeRemovalAuthorizationDto {
  @IsString()
  @Matches(/^[a-f0-9]{64}$/)
  token!: string;
}
