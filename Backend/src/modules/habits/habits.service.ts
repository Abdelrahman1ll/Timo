import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import type { AuthUser } from '../../common/auth';
import { found } from '../../common/ownership';
import { deleteRow, insertRow, updateRow, upsertRow } from '../../database/queries';
import { SettingsService } from '../settings/settings.service';
import { SyncService } from '../sync/sync.service';
import type { CreateHabitDto } from './dto/create-habit.dto';
import type { UpdateHabitDto } from './dto/update-habit.dto';
import { HabitRecord } from './entities/habit-record.entity';
import { Habit } from './entities/habit.entity';
import { habitProgress } from './helpers/streaks';

@Injectable()
export class HabitsService {
  constructor(
    @InjectRepository(Habit) private readonly habits: Repository<Habit>,
    @InjectRepository(HabitRecord) private readonly records: Repository<HabitRecord>,
    private readonly settings: SettingsService,
    private readonly sync: SyncService,
  ) {}

  async list(userId: string, date: string) {
    const [{ weekStartsOn }, habits] = await Promise.all([
      this.settings.get(userId),
      this.habits.find({
        where: { userId, archivedAt: IsNull() },
        relations: { records: true },
        order: { createdAt: 'ASC', records: { localDate: 'ASC' } },
      }),
    ]);
    return habits.map(({ records = [], ...habit }) => ({
      ...habit,
      progress: habitProgress(habit, records, date, weekStartsOn),
      records: records.filter((r) => r.localDate <= date).slice(-120),
    }));
  }

  async create(user: AuthUser, dto: CreateHabitDto) {
    if (dto.id) {
      const existing = await this.habits.findOneBy({ id: dto.id });
      if (existing) {
        if (existing.userId !== user.id) throw new ConflictException('Habit id is already in use');
        return existing;
      }
    }
    const habit = await insertRow(this.habits, { ...dto, userId: user.id });
    await this.sync.bump(user.id, user.deviceId);
    return habit;
  }

  async update(user: AuthUser, id: string, { archived, ...dto }: UpdateHabitDto) {
    const changes = { ...dto, ...(archived === undefined ? {} : { archivedAt: archived ? new Date() : null }) };
    const habit = await updateRow(this.habits, { id, userId: user.id }, changes);
    await this.sync.bump(user.id, user.deviceId);
    return habit;
  }

  async remove(user: AuthUser, id: string) {
    await deleteRow(this.habits, { id, userId: user.id }, 'Habit');
    await this.sync.bump(user.id, user.deviceId);
  }

  async record(user: AuthUser, habitId: string, localDate: string, count: number) {
    found((await this.habits.existsBy({ id: habitId, userId: user.id })) || null, 'Habit');
    if (count === 0) await this.records.delete({ habitId, localDate });
    else await upsertRow(this.records, { habitId, localDate, count }, ['habitId', 'localDate']);
    await this.sync.bump(user.id, user.deviceId);
    return { habitId, localDate, count };
  }

  async stats(userId: string, id: string, date: string) {
    const [{ weekStartsOn }, habit] = await Promise.all([
      this.settings.get(userId),
      this.habits.findOne({ where: { id, userId }, relations: { records: true }, order: { records: { localDate: 'ASC' } } }),
    ]);
    const { records = [], ...rest } = found(habit, 'Habit');
    return { habit: rest, progress: habitProgress(rest, records, date, weekStartsOn), history: records };
  }
}
