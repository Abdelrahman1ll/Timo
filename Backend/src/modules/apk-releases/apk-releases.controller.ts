import {
  BadRequestException, Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Post, Put, Query, Req, Res,
  UploadedFile, UseGuards, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { Public } from '../../common/auth';
import { AdminKeyGuard } from '../notifications/helpers/admin-key.guard';
import { publicOrigin } from '../updates/helpers/manifest';
import { ApkReleasesService } from './apk-releases.service';
import { CreateApkReleaseDto } from './dto/create-apk-release.dto';
import { LatestApkDto } from './dto/latest-apk.dto';

/** The largest piece of an APK one request may carry. */
export const CHUNK_LIMIT = 4 * 1024 * 1024;

/** Whole new versions of the app. Phones ask without signing in; uploading needs the header `x-admin-key`. */
@ApiTags('apk-releases')
@Controller('apk-releases')
export class ApkReleasesController {
  constructor(private readonly releases: ApkReleasesService) {}

  @Public()
  @Get('latest')
  async latest(@Query() query: LatestApkDto, @Req() req: Request, @Res() res: Response) {
    const release = await this.releases.next(query);
    res.setHeader('cache-control', 'private, max-age=0');
    if (!release) return void res.status(204).end();
    const { versionCode, versionName, size, sha256, message } = release;
    const url = `${publicOrigin(req.get('host') ?? '', req.protocol)}/api/v1/apk-releases/${versionCode}/file`;
    res.json({ versionCode, versionName, size, sha256, message, url });
  }

  @Public()
  @Get(':versionCode/file')
  async file(@Param('versionCode', ParseIntPipe) versionCode: number, @Res() res: Response) {
    const release = await this.releases.published(versionCode);
    res.setHeader('content-type', 'application/vnd.android.package-archive');
    res.setHeader('content-length', String(release.size));
    res.setHeader('content-disposition', `attachment; filename="timo-${versionCode}.apk"`);
    // A phone that loses the connection ends the stream; there is nothing left to answer then.
    await pipeline(Readable.from(this.releases.read(release)), res).catch(() => res.destroy());
  }

  @Public()
  @UseGuards(AdminKeyGuard)
  @ApiSecurity('admin-key')
  @Post()
  @HttpCode(204)
  create(@Body() dto: CreateApkReleaseDto) {
    return this.releases.create(dto);
  }

  // One APK is dozens of pieces, which would use up the request limit.
  @Public()
  @SkipThrottle()
  @UseGuards(AdminKeyGuard)
  @ApiSecurity('admin-key')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('chunk', { limits: { fileSize: CHUNK_LIMIT, files: 1 } }))
  @Put(':versionCode/chunks/:position')
  @HttpCode(204)
  chunk(
    @Param('versionCode', ParseIntPipe) versionCode: number,
    @Param('position', ParseIntPipe) position: number,
    @UploadedFile() file?: { buffer: Buffer },
  ) {
    if (!file) throw new BadRequestException('The piece is missing from the upload');
    return this.releases.addChunk(versionCode, position, file.buffer);
  }

  @Public()
  @UseGuards(AdminKeyGuard)
  @ApiSecurity('admin-key')
  @Post(':versionCode/publish')
  publish(@Param('versionCode', ParseIntPipe) versionCode: number) {
    return this.releases.publish(versionCode);
  }

  @Public()
  @UseGuards(AdminKeyGuard)
  @ApiSecurity('admin-key')
  @Get()
  list() {
    return this.releases.list();
  }

  @Public()
  @UseGuards(AdminKeyGuard)
  @ApiSecurity('admin-key')
  @Delete(':versionCode')
  @HttpCode(204)
  remove(@Param('versionCode', ParseIntPipe) versionCode: number) {
    return this.releases.remove(versionCode);
  }
}
