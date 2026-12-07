import { SetMetadata } from '@nestjs/common';
import { ACCESS_KEY } from 'src/constants/config';

export const AccessType = (accessType: string) => SetMetadata(ACCESS_KEY, accessType);
