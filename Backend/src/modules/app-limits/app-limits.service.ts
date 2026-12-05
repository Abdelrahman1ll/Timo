import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { AuthUser } from '../../common/auth';
import { found } from '../../common/ownership';
import { deleteRow, insertRow, updateRow } from '../../database/queries';
import { AppGroup } from '../applications/entities/app-group.entity';
import { Application } from '../applications/entities/application.entity';
import { SyncService } from '../sync/sync.service';
import type { CreateExceptionDto } from './dto/create-exception.dto';
import type { CreateLimitDto } from './dto/create-limit.dto';
import type { UpdateLimitDto } from './dto/update-limit.dto';
import { AppLimit } from './entities/app-limit.entity';
import { LimitException } from './entities/limit-exception.entity';

/** Validated nested DTOs are class instances; the JSON column stores plain objects. */
function toRow<T extends UpdateLimitDto>({ blockWindows, ...rest }: T) {
  return { ...rest, blockWindows: blockWindows?.map((w) => ({ days: w.days, start: w.start, end: w.end })) ?? blockWindows };
}

@Injectable()
export class AppLimitsService {
  constructor(
    @InjectRepository(AppLimit) private readonly limits: Repository<AppLimit>,
    @InjectRepository(LimitException) private readonly exceptions: Repository<LimitException>,
    @InjectRepository(Application) private readonly applications: Repository<Application>,
    @InjectRepository(AppGroup) private readonly groups: Repository<AppGroup>,
    private readonly sync: SyncService,
  ) {}

  list(userId: string) {
    return this.limits.find({
      where: { userId },
      relations: { application: true, group: { apps: true } },
      order: { createdAt: 'ASC' },
    });
  }

  async create(user: AuthUser, { scope, applicationId, groupId, ...dto }: CreateLimitDto) {
    const target = scope === 'APP' ? applicationId : groupId;
    if (!target || (applicationId && groupId)) {
      throw new BadRequestException('Provide applicationId for an APP limit or groupId for a GROUP limit');
    }
    if (dto.dailyMinutes == null && !dto.blockWindows?.length && !Object.keys(dto.dayOverrides ?? {}).length) {
      throw new BadRequestException('A limit needs a time budget or a blocked window');
    }
    if (dto.id) {
      const existing = await this.limits.findOneBy({ id: dto.id, userId: user.id });
      if (existing) return existing;
    }
    const owned = { id: target, userId: user.id };
    found(
      (scope === 'APP' ? await this.applications.existsBy(owned) : await this.groups.existsBy(owned)) || null,
      scope === 'APP' ? 'Application' : 'Group',
    );
    const limit = await insertRow(this.limits, {
      ...toRow(dto),
      userId: user.id,
      scope,
      applicationId: applicationId ?? null,
      groupId: groupId ?? null,
    });
    await this.sync.bump(user.id, user.deviceId);
    return limit;
  }

  async update(user: AuthUser, id: string, dto: UpdateLimitDto) {
    const limit = await updateRow(this.limits, { id, userId: user.id }, toRow(dto));
    await this.sync.bump(user.id, user.deviceId);
    return limit;
  }

  async remove(user: AuthUser, id: string) {
    await deleteRow(this.limits, { id, userId: user.id }, 'Limit');
    await this.sync.bump(user.id, user.deviceId);
  }

  /** Records a temporary-access grant. Idempotent so offline grants can be replayed. */
  async grantException(user: AuthUser, limitId: string, dto: CreateExceptionDto) {
    const limit = found(await this.limits.findOneBy({ id: limitId, userId: user.id }), 'Limit');
    const existing = await this.exceptions.findOneBy({ clientId: dto.clientId, limitId });
    if (existing) return existing;
    if (!limit.allowExceptions) throw new ForbiddenException('This limit does not allow exceptions');
    const used = await this.exceptions.countBy({ limitId, localDate: dto.localDate });
    if (used >= limit.maxExceptionsPerDay) throw new ForbiddenException('No exceptions left today');
    const grantedAt = new Date(dto.grantedAt);
    const exception = await insertRow(this.exceptions, {
      limitId,
      clientId: dto.clientId,
      localDate: dto.localDate,
      reason: dto.reason,
      grantedAt,
      expiresAt: new Date(grantedAt.getTime() + limit.exceptionMinutes * 60_000),
    });
    await this.sync.bump(user.id, user.deviceId);
    return exception;
  }
}
