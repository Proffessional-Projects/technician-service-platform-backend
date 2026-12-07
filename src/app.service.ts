import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { Config } from './constants/config';

export interface IServerStatus {
  message: string;
  status: string;
  timestamp: string;
  uptime: string;
  memoryUsage: NodeJS.MemoryUsage;
  cpuUsage: NodeJS.CpuUsage;
  environment: string;
  environmentFromService: string;
}
@Injectable()
export class AppService {
  constructor(private readonly configService: ConfigService) {}
  getStatus(): IServerStatus {
    const serverStatus: IServerStatus = {
      message: 'Equipment Daddy API service up and running!!',
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: `${Math.floor(process.uptime())} seconds`,
      memoryUsage: process.memoryUsage(),
      cpuUsage: process.cpuUsage(),
      environmentFromService: this.configService.get<string>(Config.NODE_ENV) || 'not set',
      environment: process.env.NODE_ENV || 'not set',
    };
    return serverStatus;
  }
}
