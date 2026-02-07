import { Body, Controller, Post } from '@nestjs/common';
import { spawn } from 'child_process';
import { randomUUID } from 'crypto';
import { JobService } from './job.service.js';

function run(cmd: string, args: string[]): Promise<number> {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { stdio: 'inherit' });
    p.on('close', (code) => resolve(code ?? 1));
  });
}

@Controller('jobs')
export class JobsController {
  constructor(private jobs: JobService) {}

  @Post('start')
  async start(@Body() body: { url: string; text?: string; voice?: string; preset?: string }) {
    const jobId = `job_${randomUUID()}`;
    const apiBase = process.env.API_BASE || 'http://localhost:3000';
    const progressUrl = `${apiBase}/progress`;
    const abortUrl = `${apiBase}/abort/${jobId}`;
    const workersPython = process.env.WORKERS_PYTHON || 'python';

    await this.jobs.createOrUpdate({ jobId, url: body.url, text: body.text, voice: body.voice, preset: body.preset, status: 'started' });

    let code = await run(workersPython, ['workers/ingest/ingest.py', '--url', body.url, '--out', './shared/renders/input.mp4', '--job-id', jobId, '--progress-url', progressUrl, '--abort-url', abortUrl]);
    if (code !== 0) { await this.jobs.updateStatus(jobId, 'failed'); return { ok: false, jobId, stage: 'ingest', code }; }

    code = await run(workersPython, ['workers/stt/stt.py', '--input', './shared/renders/input.mp4', '--model', 'small', '--device', 'cpu', '--job-id', jobId, '--progress-url', progressUrl, '--style', './templates/styles/captions_karaoke.ass']);
    if (code !== 0) { await this.jobs.updateStatus(jobId, 'failed'); return { ok: false, jobId, stage: 'stt', code }; }

    let voiceOut = './shared/audio/voice.wav';
    if (body.text && body.voice) {
      code = await run(workersPython, ['workers/tts/tts_piper.py', '--text', body.text, '--voice', body.voice, '--out', voiceOut, '--job-id', jobId, '--progress-url', progressUrl, '--abort-url', abortUrl]);
      if (code !== 0) { await this.jobs.updateStatus(jobId, 'failed'); return { ok: false, jobId, stage: 'tts', code }; }
    }

    let audioSource = './shared/renders/input.mp4';
    let mixedOut = './shared/audio/mix.wav';
    if (body.text && body.voice) {
      code = await run(workersPython, ['workers/edit/mix_audio.py', '--voice', voiceOut, '--source', audioSource, '--out', mixedOut, '--duck', '0.4', '--bgm_gain', '-6.0', '--job-id', jobId, '--progress-url', progressUrl, '--abort-url', abortUrl]);
      if (code !== 0) { await this.jobs.updateStatus(jobId, 'failed'); return { ok: false, jobId, stage: 'mix', code }; }
      audioSource = mixedOut;
    }

    const preset = body.preset || './templates/presets/hook_broll.yaml';
    code = await run(workersPython, ['workers/render/render.py', '--input', './shared/renders/input.mp4', '--captions', './shared/captions/input.ass', '--preset', preset, '--out', './shared/renders/final.mp4', '--job-id', jobId, '--progress-url', progressUrl, '--abort-url', abortUrl]);
    if (code !== 0) { await this.jobs.updateStatus(jobId, 'failed'); return { ok: false, jobId, stage: 'render', code }; }

    await this.jobs.updateStatus(jobId, 'done', './shared/renders/final.mp4');
    return { ok: true, jobId, output: './shared/renders/final.mp4' };
  }
}