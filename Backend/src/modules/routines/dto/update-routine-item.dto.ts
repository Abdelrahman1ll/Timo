import { PartialType } from '@nestjs/swagger';
import { RoutineItemDto } from './routine-item.dto';

export class UpdateRoutineItemDto extends PartialType(RoutineItemDto) {}
