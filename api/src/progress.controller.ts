import { Body, Controller, Post } from '@nestjs/common';
import { ProgressGateway } from './progress.gateway.js';
import { ProgressLogService } from './progress-log.service.js';

@Controller('progress')
export class ProgressController {
  constructor(private readonly gateway: ProgressGateway, private readonly log: ProgressLogService) {}

  @Post()
  async postProgress(@Body() body: { jobId: string; stage: string; percent?: number; message?: string }) {
    await this.log.log(body);
    this.gateway.emitProgress(body);
    return { ok: true };
  }
}