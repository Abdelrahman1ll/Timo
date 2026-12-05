import { NotFoundException } from '@nestjs/common';

/** Another user's record and a missing record are indistinguishable on purpose. */
export function found<T>(record: T | null | undefined, what = 'Record'): T {
  if (!record) throw new NotFoundException(`${what} not found`);
  return record;
}
