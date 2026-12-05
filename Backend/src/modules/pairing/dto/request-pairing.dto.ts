import { Transform } from 'class-transformer';
import { Matches } from 'class-validator';
import { CODE_PATTERN, normalizeCode } from '../helpers/pairing-code';

export class RequestPairingDto {
  @Transform(({ value }) => (typeof value === 'string' ? normalizeCode(value) : value))
  @Matches(CODE_PATTERN, { message: 'code is not a pairing code' })
  code!: string;
}
