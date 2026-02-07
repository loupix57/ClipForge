import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { ProgressGateway } from './progress.gateway.js';
import { ProgressController } from './progress.controller.js';
import { AbortService } from './abort.service.js';
import { AbortController } from './abort.controller.js';
import { JobsController } from './jobs.controller.js';
import { PrismaService } from './prisma.service.js';
import { JobService } from './job.service.js';
import { ProgressLogService } from './progress-log.service.js';
import { JobsQueryController } from './jobs.query.controller.js';
import { TikTokController } from './tiktok.controller.js';

@Module({
  imports: [],
  controllers: [AppController, ProgressController, AbortController, JobsController, JobsQueryController, TikTokController],
  providers: [ProgressGateway, AbortService, PrismaService, JobService, ProgressLogService],
})
export class AppModule {}