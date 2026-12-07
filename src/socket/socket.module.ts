import { Global, Module } from '@nestjs/common';

import { SocketService } from './socket.service';

@Global() // Make this module global so SocketService is available everywhere
@Module({
  providers: [SocketService],
  exports: [SocketService],
})
export class SocketModule {}
