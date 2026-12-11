import {
  BadRequestException, Body, Controller, Delete, Get, Headers, HttpCode, Param, ParseUUIDPipe, Post, Req, Res,
  UploadedFiles, UseGuards, UseInterceptors,
} from '@nestjs/common';
import { AnyFilesInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { Public } from '../../common/auth';
import { AdminKeyGuard } from '../notifications/helpers/admin-key.guard';
import { PublishUpdateDto } from './dto/publish-update.dto';
import { buildManifest, publicOrigin } from './helpers/manifest';
import { UpdatesService, type UploadedUpdateFile } from './updates.service';

/**
 * Over-the-air updates for the app, in the Expo Updates protocol. Phones ask without signing in;
 * publishing needs the header `x-admin-key`.
 */
@ApiTags('updates')
@Controller('updates')
export class UpdatesController {
  constructor(private readonly updates: UpdatesService) {}

  @Public()
  @Get('manifest')
  async manifest(@Headers() headers: Record<string, string | undefined>, @Req() req: Request, @Res() res: Response) {
    const platform = headers['expo-platform'];
    const runtimeVersion = headers['expo-runtime-version'];
    if ((platform !== 'android' && platform !== 'ios') || !runtimeVersion || runtimeVersion.length > 100) {
      throw new BadRequestException('expo-platform and expo-runtime-version headers are required');
    }
    const clientId = headers['eas-client-id'];
    const current = headers['expo-current-update-id'];
    const update =
      clientId && clientId.length <= 64
        ? await this.updates.next({
            platform,
            runtimeVersion,
            clientId,
            currentUpdateId: current && current.length <= 36 ? current.toLowerCase() : null,
          })
        : null;

    res.setHeader('expo-protocol-version', '1');
    res.setHeader('expo-sfv-version', '0');
    res.setHeader('cache-control', 'private, max-age=0');
    if (!update) return void res.status(204).end();
    const filesUrl = `${publicOrigin(req.get('host') ?? '', req.protocol)}/api/v1/updates/files`;
    res.setHeader('content-type', 'application/expo+json; charset=utf-8');
    res.send(JSON.stringify(buildManifest(update, filesUrl)));
  }

  // One update is dozens of files, which would use up the request limit.
  @Public()
  @SkipThrottle()
  @Get('files/:hash')
  async file(@Param('hash') hash: string, @Res() res: Response) {
    const file = await this.updates.file(hash);
    res.setHeader('content-type', file.contentType);
    // A file is named by its content, so it never changes.
    res.setHeader('cache-control', 'public, max-age=31536000, immutable');
    res.send(file.data);
  }

  @Public()
  @UseGuards(AdminKeyGuard)
  @ApiSecurity('admin-key')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(AnyFilesInterceptor({ limits: { fileSize: 30 * 1024 * 1024, files: 500 } }))
  @Post()
  publish(@Body() dto: PublishUpdateDto, @UploadedFiles() files: UploadedUpdateFile[] = []) {
    return this.updates.publish(dto, files);
  }

  @Public()
  @UseGuards(AdminKeyGuard)
  @ApiSecurity('admin-key')
  @Get()
  list() {
    return this.updates.list();
  }

  @Public()
  @UseGuards(AdminKeyGuard)
  @ApiSecurity('admin-key')
  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.updates.remove(id);
  }
}
