import { ConflictException, Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import type { AuthUser } from '../../common/auth';
import { found } from '../../common/ownership';
import { addDays } from '../../common/time';
import { deleteRow, insertIfMissing, insertRow, updateRow } from '../../database/queries';
import { SyncService } from '../sync/sync.service';
import type { CreateRoutineDto } from './dto/create-routine.dto';
import type { RoutineItemDto } from './dto/routine-item.dto';
import type { UpdateRoutineItemDto } from './dto/update-routine-item.dto';
import type { UpdateRoutineDto } from './dto/update-routine.dto';
import { RoutineItemCompletion } from './entities/routine-item-completion.entity';
import { RoutineItem } from './entities/routine-item.entity';
import { Routine } from './entities/routine.entity';

const itemData = ({ id, title, description, startTime, endTime, days, reminderOffset }: RoutineItemDto) => ({
  id,
  title,
  description,
  startTime,
  endTime,
  days,
  reminderOffset,
});

@Injectable()
export class RoutinesService {
  constructor(
    @InjectRepository(Routine) private readonly routines: Repository<Routine>,
    @InjectRepository(RoutineItem) private readonly items: Repository<RoutineItem>,
    @InjectRepository(RoutineItemCompletion) private readonly completions: Repository<RoutineItemCompletion>,
    @InjectDataSource() private readonly database: DataSource,
    private readonly sync: SyncService,
  ) {}

  /** With a date, only the completions of the 30 days up to it are included. */
  list(userId: string, date?: string) {
    const recent = date ? 'completion.localDate BETWEEN :since AND :date' : undefined;
    return this.routines
      .createQueryBuilder('routine')
      .leftJoinAndSelect('routine.items', 'item')
      .leftJoinAndSelect('item.completions', 'completion', recent, date ? { since: addDays(date, -30), date } : undefined)
      .where('routine.userId = :userId', { userId })
      .orderBy('routine.createdAt', 'ASC')
      .addOrderBy('item.startTime', 'ASC')
      .getMany();
  }

  private async changed<T>(user: AuthUser, result: T): Promise<T> {
    await this.sync.bump(user.id, user.deviceId);
    return result;
  }

  private withItems(id: string) {
    return this.routines.findOne({ where: { id }, relations: { items: true } });
  }

  async create(user: AuthUser, { id, name, items = [] }: CreateRoutineDto) {
    if (id) {
      const existing = await this.withItems(id);
      if (existing) {
        if (existing.userId !== user.id) throw new ConflictException('Routine id is already in use');
        return existing;
      }
    }
    const routineId = await this.database.transaction(async (manager) => {
      const routine = await insertRow(manager.getRepository(Routine), { id, name, userId: user.id });
      for (const item of items) await insertRow(manager.getRepository(RoutineItem), { ...itemData(item), routineId: routine.id });
      return routine.id;
    });
    return this.changed(user, await this.withItems(routineId));
  }

  async update(user: AuthUser, id: string, dto: UpdateRoutineDto) {
    return this.changed(user, await updateRow(this.routines, { id, userId: user.id }, dto));
  }

  async remove(user: AuthUser, id: string) {
    await deleteRow(this.routines, { id, userId: user.id }, 'Routine');
    await this.changed(user, null);
  }

  async addItem(user: AuthUser, routineId: string, dto: RoutineItemDto) {
    found((await this.routines.existsBy({ id: routineId, userId: user.id })) || null, 'Routine');
    if (dto.id) {
      const existing = await this.items.findOneBy({ id: dto.id, routineId });
      if (existing) return existing;
    }
    return this.changed(user, await insertRow(this.items, { ...itemData(dto), routineId }));
  }

  /** An item belongs to whoever owns its routine. */
  private async assertItem(userId: string, id: string) {
    found((await this.items.existsBy({ id, routine: { userId } })) || null, 'Routine item');
  }

  async updateItem(user: AuthUser, id: string, dto: UpdateRoutineItemDto) {
    await this.assertItem(user.id, id);
    return this.changed(user, await updateRow(this.items, { id }, { ...dto, id: undefined }, 'Routine item'));
  }

  async removeItem(user: AuthUser, id: string) {
    await this.assertItem(user.id, id);
    await this.items.delete({ id });
    await this.changed(user, null);
  }

  async setCompleted(user: AuthUser, itemId: string, localDate: string, completed: boolean) {
    await this.assertItem(user.id, itemId);
    if (completed) await insertIfMissing(this.completions, { itemId, localDate });
    else await this.completions.delete({ itemId, localDate });
    return this.changed(user, { itemId, localDate, completed });
  }
}
