import * as crypto from 'crypto';
import { Request } from 'express';

export const extractDeviceInfo = (req: Request) => {
  const userAgent = req.headers['user-agent'] || 'unknown';
  const deviceType = userAgent.includes('Mobile') ? 'mobile' : 'desktop';
  const deviceId = crypto.randomBytes(16).toString('hex');
  return { deviceType, deviceId };
};
