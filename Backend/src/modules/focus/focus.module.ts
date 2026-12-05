import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FocusSession } from './entities/focus-session.entity';
import { Task } from '../tasks/entities/task.entity';
import { FocusController } from './focus.controller';
import { FocusService } from './focus.service';

@Module({
  imports: [TypeOrmModule.forFeature([FocusSession, Task])],
  controllers: [FocusController],
  providers: [FocusService],
})
export class FocusModule {}
