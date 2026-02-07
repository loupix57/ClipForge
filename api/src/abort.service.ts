import { Injectable } from '@nestjs/common';

@Injectable()
export class AbortService {
  private aborted = new Set<string>();

  setAborted(jobId: string, value: boolean): void {
    if (value) this.aborted.add(jobId);
    else this.aborted.delete(jobId);
  }

  isAborted(jobId: string): boolean {
    return this.aborted.has(jobId);
  }
}