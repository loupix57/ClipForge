import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

@Injectable()
export class ProgressLogService {
  constructor(private prisma: PrismaService) {}

  async log(event: { jobId: string; stage: string; percent?: number; message?: string }) {
    return this.prisma.progressEvent.create({ data: event });
  }

  async list(jobId: string) {
    return this.prisma.progressEvent.findMany({ where: { jobId }, orderBy: { createdAt: 'asc' } });
  }
}