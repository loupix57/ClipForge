import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

@Injectable()
export class JobService {
  constructor(private prisma: PrismaService) {}

  async createOrUpdate(params: { jobId: string; url: string; text?: string; voice?: string; preset?: string; status?: string; output?: string; }) {
    const { jobId, url, text, voice, preset, status, output } = params;
    return this.prisma.job.upsert({
      where: { jobId },
      create: { jobId, url, text, voice, preset, status: status ?? 'created', output },
      update: { url, text, voice, preset, status, output },
    });
  }

  async updateStatus(jobId: string, status: string, output?: string) {
    return this.prisma.job.update({ where: { jobId }, data: { status, output } });
  }

  async list() {
    return this.prisma.job.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async get(jobId: string) {
    return this.prisma.job.findUnique({ where: { jobId } });
  }
}