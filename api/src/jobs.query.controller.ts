import { Controller, Get, Param } from '@nestjs/common';
import { JobService } from './job.service.js';
import { ProgressLogService } from './progress-log.service.js';

@Controller('jobs')
export class JobsQueryController {
  constructor(private jobs: JobService, private logs: ProgressLogService) {}

  @Get()
  async list() {
    return this.jobs.list();
  }

  @Get(':jobId')
  async get(@Param('jobId') jobId: string) {
    const job = await this.jobs.get(jobId);
    const events = await this.logs.list(jobId);
    return { job, events };
  }
}