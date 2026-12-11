import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash } from 'node:crypto';
import { IsNull, LessThan, MoreThan, Not, Repository } from 'typeorm';
import { intervalSeconds, openSlots } from '../updates/helpers/rollout';
import { CreateApkReleaseDto } from './dto/create-apk-release.dto';
import { LatestApkDto } from './dto/latest-apk.dto';
import { ApkChunk } from './entities/apk-chunk.entity';
import { ApkDevice } from './entities/apk-device.entity';
import { ApkRelease } from './entities/apk-release.entity';

/** Phones silent for longer than this no longer count towards the pace of a rollout. */
const ACTIVE_MS = 30 * 24 * 3600 * 1000;
/** An APK is about 100 MB, so only the newest and the one before it are kept. */
const KEPT = 2;

@Injectable()
export class ApkReleasesService {
  constructor(
    @InjectRepository(ApkRelease) private readonly releases: Repository<ApkRelease>,
    @InjectRepository(ApkChunk) private readonly chunks: Repository<ApkChunk>,
    @InjectRepository(ApkDevice) private readonly devices: Repository<ApkDevice>,
  ) {}

  /** The first step of an upload. Starting again replaces an upload that did not finish. */
  async create(dto: CreateApkReleaseDto) {
    const newest = await this.newest();
    if (newest && dto.versionCode <= newest.versionCode) {
      throw new ConflictException(`Version code must be higher than ${newest.versionCode}, the one already published`);
    }
    await this.discard(dto.versionCode);
    await this.releases.insert({
      versionCode: dto.versionCode,
      versionName: dto.versionName,
      size: dto.size,
      sha256: dto.sha256,
      chunks: dto.chunks,
      message: dto.message ?? null,
      intervalSeconds: dto.everyMinutes === undefined ? null : dto.everyMinutes * 60,
    });
  }

  async addChunk(versionCode: number, position: number, data: Buffer) {
    const release = await this.releases.findOneBy({ versionCode });
    if (!release) throw new NotFoundException('Release not found');
    if (release.publishedAt) throw new ConflictException('This release is already published');
    if (position < 0 || position >= release.chunks) throw new BadRequestException('No such piece');
    await this.chunks.upsert({ versionCode, position, data }, ['versionCode', 'position']);
  }

  /** The last step: checks the file arrived whole, then starts handing it to phones. */
  async publish(versionCode: number, now = new Date()) {
    const release = await this.releases.findOneBy({ versionCode });
    if (!release) throw new NotFoundException('Release not found');
    const hash = createHash('sha256');
    let size = 0;
    for (let position = 0; position < release.chunks; position++) {
      const chunk = await this.chunks.findOneBy({ versionCode, position });
      if (!chunk) throw new BadRequestException(`Piece ${position} is missing`);
      hash.update(chunk.data);
      size += chunk.data.length;
    }
    if (size !== release.size || hash.digest('hex') !== release.sha256) {
      throw new BadRequestException('The uploaded file does not match its size and hash');
    }
    await this.releases.update({ versionCode }, { publishedAt: now });

    const old = await this.releases.find({ where: { versionCode: LessThan(versionCode) }, order: { versionCode: 'DESC' } });
    for (const stale of old.slice(KEPT - 1)) await this.discard(stale.versionCode);

    const phones = await this.activeDevices(now);
    return { versionCode, phones, intervalSeconds: Math.round(release.intervalSeconds ?? intervalSeconds(phones)) };
  }

  /** The newer APK this phone should download now, or null: it is up to date, or its turn has not come. */
  async next({ clientId, versionCode }: LatestApkDto, now = new Date()): Promise<ApkRelease | null> {
    const known = await this.devices.findOneBy({ clientId });
    await this.devices.upsert({ clientId, versionCode, lastSeenAt: now }, ['clientId']);

    const latest = await this.newest();
    if (!latest || latest.versionCode <= versionCode) return null;
    // A phone that already had its turn keeps hearing of it until it installs.
    if (known?.grantedVersionCode === latest.versionCode) return latest;

    const slots = openSlots(latest.publishedAt!, now, await this.activeDevices(now), latest.intervalSeconds);
    // One statement, so two phones asking together cannot take the same turn.
    const taken = await this.releases
      .createQueryBuilder()
      .update()
      .set({ granted: () => 'granted + 1' })
      .where('versionCode = :code AND granted < :slots', { code: latest.versionCode, slots })
      .execute();
    if (!taken.affected) return null;
    await this.devices.update({ clientId }, { grantedVersionCode: latest.versionCode });
    return latest;
  }

  async published(versionCode: number) {
    const release = await this.releases.findOneBy({ versionCode, publishedAt: Not(IsNull()) });
    if (!release) throw new NotFoundException('Release not found');
    return release;
  }

  /** The file, one piece at a time, so it is never all in memory. */
  async *read(release: Pick<ApkRelease, 'versionCode' | 'chunks'>) {
    for (let position = 0; position < release.chunks; position++) {
      const chunk = await this.chunks.findOneBy({ versionCode: release.versionCode, position });
      if (!chunk) throw new NotFoundException('Release file is incomplete');
      yield chunk.data;
    }
  }

  async list() {
    const releases = await this.releases.find({ order: { versionCode: 'DESC' } });
    return Promise.all(
      releases.map(async ({ versionCode, versionName, message, publishedAt, granted }) => ({
        versionCode,
        versionName,
        message,
        publishedAt,
        sentTo: granted,
        installedOn: await this.devices.countBy({ versionCode }),
        phones: await this.activeDevices(),
      })),
    );
  }

  async remove(versionCode: number) {
    if (!(await this.discard(versionCode))) throw new NotFoundException('Release not found');
  }

  private newest() {
    return this.releases.findOne({ where: { publishedAt: Not(IsNull()) }, order: { versionCode: 'DESC' } });
  }

  private async discard(versionCode: number) {
    await this.chunks.delete({ versionCode });
    return !!(await this.releases.delete({ versionCode })).affected;
  }

  private activeDevices(now = new Date()) {
    return this.devices.countBy({ lastSeenAt: MoreThan(new Date(now.getTime() - ACTIVE_MS)) });
  }
}
