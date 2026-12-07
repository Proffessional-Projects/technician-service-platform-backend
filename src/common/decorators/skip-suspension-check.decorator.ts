import { SetMetadata } from '@nestjs/common';

export const SKIP_SUSPENSION_CHECK = 'skipSuspensionCheck';
export const SkipSuspensionCheck = () => SetMetadata(SKIP_SUSPENSION_CHECK, true);
