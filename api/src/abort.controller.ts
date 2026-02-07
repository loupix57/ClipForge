import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { AbortService } from './abort.service.js';
import { ProgressGateway } from './progress.gateway.js';

@Controller('abort')
export class AbortController {
  constructor(private readonly aborts: AbortService, private readonly gateway: ProgressGateway) {}

  @Post()
  set(@Body() body: { jobId: string; abort: boolean }) {
    this.aborts.setAborted(body.jobId, body.abort);
    if (body.abort) {
      this.gateway.emitProgress({ jobId: body.jobId, stage: 'abort:requested', message: 'Annulation demandée' });
    }
    return { ok: true, aborted: this.aborts.isAborted(body.jobId) };
  }

  @Post('reset')
  reset(@Body() body: { jobId: string }) {
    this.aborts.setAborted(body.jobId, false);
    return { ok: true };
  }

  @Get(':jobId')
  get(@Param('jobId') jobId: string) {
    return { aborted: this.aborts.isAborted(jobId) };
  }
}