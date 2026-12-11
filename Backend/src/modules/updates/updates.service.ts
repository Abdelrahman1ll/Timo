import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import { PublishUpdateDto } from './dto/publish-update.dto';
import { AppUpdate, type UpdateAsset } from './entities/app-update.entity';
import { UpdateDevice } from './entities/update-device.entity';
import { UpdateFile } from './entities/update-file.entity';
import { contentTypeFor, sha256 } from './helpers/manifest';
import { intervalSeconds, openSlots } from './helpers/rollout';

export interface UploadedUpdateFile {
  originalname: string;
  buffer: Buffer;
}

export interface UpdateRequest {
  platform: string;
  runtimeVersion: string;
  clientId: string;
  currentUpdateId: string | null;
}

/** Phones silent for longer than this no longer count towards the pace of a rollout. */
const ACTIVE_MS = 30 * 24 * 3600 * 1000;

@Injectable()
export class UpdatesService {
  constructor(
    @InjectRepository(AppUpdate) private readonly updates: Repository<AppUpdate>,
    @InjectRepository(UpdateFile) private readonly files: Repository<UpdateFile>,
    @InjectRepository(UpdateDevice) private readonly devices: Repository<UpdateDevice>,
  ) {}

  /** The upload holds the JavaScript bundle under the name `bundle`, and each asset under its key. */
  async publish(dto: PublishUpdateDto, uploaded: UploadedUpdateFile[]) {
    const byName = new Map(uploaded.map((file) => [file.originalname, file.buffer]));
    const expoClient = JSON.parse(dto.expoClient) as unknown;
    const list = JSON.parse(dto.assets) as unknown;
    if (!expoClient || typeof expoClient !== 'object' || Array.isArray(expoClient)) {
      throw new BadRequestException('expoClient must be a JSON object');
    }
    if (!Array.isArray(list) || !list.every((a) => typeof a?.key === 'string' && typeof a?.ext === 'string')) {
      throw new BadRequestException('assets must be a JSON array of { key, ext }');
    }

    const store = async (name: string, contentType: string, key: string, fileExtension: string): Promise<UpdateAsset> => {
      const data = byName.get(name);
      if (!data) throw new BadRequestException(`File "${name}" is missing from the upload`);
      const hash = sha256(data);
      await this.files.createQueryBuilder().insert().values({ hash, contentType, data }).orIgnore().updateEntity(false).execute();
      return { hash, key, contentType, fileExtension };
    };

    const launchAsset = await store('bundle', 'application/javascript', 'bundle', '.bundle');
    const assets: UpdateAsset[] = [];
    for (const { key, ext } of list as { key: string; ext: string }[]) {
      assets.push(await store(key, contentTypeFor(ext), key, `.${ext}`));
    }

    const { platform, runtimeVersion } = dto;
    const previous = await this.updates.findOne({ where: { platform }, order: { number: 'DESC' } });
    const number = (previous?.number ?? 0) + 1;
    const chosen = dto.everyMinutes === undefined ? null : dto.everyMinutes * 60;
    await this.updates.insert({
      platform,
      runtimeVersion,
      number,
      message: dto.message ?? null,
      launchAsset,
      assets,
      expoClient: expoClient as Record<string, never>,
      intervalSeconds: chosen,
    });

    // 0 compatible phones means the native code changed: they need a new APK before they can take updates.
    const compatibleDevices = await this.activeDevices(platform, runtimeVersion);
    return {
      number,
      platform,
      runtimeVersion,
      compatibleDevices,
      intervalSeconds: Math.round(chosen ?? intervalSeconds(compatibleDevices)),
    };
  }

  /** The update this phone should download now, or null: it is up to date, or its turn has not come. */
  async next(request: UpdateRequest, now = new Date()): Promise<AppUpdate | null> {
    const { platform, runtimeVersion, clientId, currentUpdateId } = request;
    const known = await this.devices.findOneBy({ clientId });
    await this.devices.upsert({ clientId, platform, runtimeVersion, currentUpdateId, lastSeenAt: now }, ['clientId']);

    const latest = await this.updates.findOne({ where: { platform, runtimeVersion }, order: { number: 'DESC' } });
    if (!latest || latest.id.toLowerCase() === currentUpdateId) return null;
    // A download that was cut off is offered again without taking a second turn.
    if (known?.grantedUpdateId === latest.id) return latest;

    const devices = await this.activeDevices(platform, runtimeVersion, now);
    const slots = openSlots(latest.createdAt, now, devices, latest.intervalSeconds);
    // One statement, so two phones asking together cannot take the same turn.
    const taken = await this.updates
      .createQueryBuilder()
      .update()
      .set({ granted: () => 'granted + 1' })
      .where('id = :id AND granted < :slots', { id: latest.id, slots })
      .execute();
    if (!taken.affected) return null;
    await this.devices.update({ clientId }, { grantedUpdateId: latest.id });
    return latest;
  }

  async file(hash: string) {
    const file = await this.files.findOne({ where: { hash }, select: { hash: true, contentType: true, data: true } });
    if (!file) throw new NotFoundException('File not found');
    return file;
  }

  /** The published updates, newest first, with how far each has reached. */
  async list() {
    const published = await this.updates.find({ order: { createdAt: 'DESC' }, take: 20 });
    return Promise.all(
      published.map(async ({ id, number, platform, runtimeVersion, message, granted, createdAt }) => ({
        id,
        number,
        platform,
        runtimeVersion,
        message,
        createdAt,
        sentTo: granted,
        installedOn: await this.devices.countBy({ currentUpdateId: id }),
        compatibleDevices: await this.activeDevices(platform, runtimeVersion),
      })),
    );
  }

  /** Stops an update from reaching more phones. Those that have it keep it until a newer one. */
  async remove(id: string) {
    const { affected } = await this.updates.delete({ id });
    if (!affected) throw new NotFoundException('Update not found');
  }

  private activeDevices(platform: string, runtimeVersion: string, now = new Date()) {
    return this.devices.countBy({ platform, runtimeVersion, lastSeenAt: MoreThan(new Date(now.getTime() - ACTIVE_MS)) });
  }
}
