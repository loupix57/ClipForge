import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server } from 'socket.io';

@WebSocketGateway({ cors: { origin: '*' } })
export class ProgressGateway {
  @WebSocketServer()
  server!: Server;

  emitProgress(event: { jobId: string; stage: string; percent?: number; message?: string }) {
    this.server.emit('progress', event);
  }
}