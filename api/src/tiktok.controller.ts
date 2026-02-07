import { Body, Controller, Get, Post } from '@nestjs/common';
import { uploadToTikTok } from './tiktok.playwright.js';

@Controller('tiktok')
export class TikTokController {
  @Get('auth/url')
  getAuthUrl() {
    return { url: 'https://www.tiktok.com/login' };
  }

  @Post('auth/callback')
  callback(@Body() body: any) {
    return { ok: true, received: body };
  }

  @Post('upload')
  async upload(@Body() body: { path: string; title?: string; tags?: string[]; storageStatePath?: string }) {
    const res = await uploadToTikTok({ videoPath: body.path, title: body.title, tags: body.tags, storageStatePath: body.storageStatePath });
    return res;
  }

  @Get('status')
  status() {
    return { ok: true, uploads: [] };
  }
}