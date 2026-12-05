import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Routine } from './entities/routine.entity';
import { RoutineItem } from './entities/routine-item.entity';
import { RoutineItemCompletion } from './entities/routine-item-completion.entity';
import { RoutinesController } from './routines.controller';
import { RoutinesService } from './routines.service';

@Module({
  imports: [TypeOrmModule.forFeature([Routine, RoutineItem, RoutineItemCompletion])],
  controllers: [RoutinesController],
  providers: [RoutinesService],
})
export class RoutinesModule {}
