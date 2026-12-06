import { Controller, Get, NotFoundException, Param, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../common/auth';
import type { Response } from 'express';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ANDROID_DOWNLOAD_URL, APP_GUIDE_URL, IOS_DOWNLOAD_URL } from './landing.config';

const ALLOWED_ASSETS: Record<string, { path: string; contentType: string }> = {
  'styles.css': { path: join('assets', 'styles.css'), contentType: 'text/css; charset=utf-8' },
  'logo.png': { path: join('assets', 'logo.png'), contentType: 'image/png' },
  'favicon.png': { path: join('assets', 'favicon.png'), contentType: 'image/png' },
};

function resolveLandingDir(): string {
  if (existsSync(join(__dirname, 'index.html'))) {
    return __dirname;
  }
  return resolve(process.cwd(), 'src', 'landing');
}

function escapeHtmlAttr(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

@ApiExcludeController()
@Public()
@SkipThrottle()
@Controller()
export class LandingController {
  private readonly landingDir = resolveLandingDir();

  @Get()
  getLandingPage(@Res() res: Response): void {
    const htmlPath = join(this.landingDir, 'index.html');
    const template = readFileSync(htmlPath, 'utf8');
    const html = template
      .replaceAll('{{ANDROID_DOWNLOAD_URL}}', escapeHtmlAttr(ANDROID_DOWNLOAD_URL))
      .replaceAll('{{IOS_DOWNLOAD_URL}}', escapeHtmlAttr(IOS_DOWNLOAD_URL))
      .replaceAll('{{APP_GUIDE_URL}}', escapeHtmlAttr(APP_GUIDE_URL));

    res.type('text/html; charset=utf-8').send(html);
  }

  @Get('landing-assets/:file')
  getLandingAsset(@Param('file') file: string, @Res() res: Response): void {
    const asset = ALLOWED_ASSETS[file];
    if (!asset) {
      throw new NotFoundException('Asset not found');
    }

    const assetPath = join(this.landingDir, asset.path);
    if (!existsSync(assetPath)) {
      throw new NotFoundException('Asset not found');
    }

    res.type(asset.contentType).send(readFileSync(assetPath));
  }
}
