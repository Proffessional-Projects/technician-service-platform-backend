import { applyDecorators, UseGuards } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';

import { JwtAuthGuard } from '../../JWT/guards/jwt-auth.guard';
import { SuspensionGuard } from '../guards/suspension.guard';

export function Auth() {
  return applyDecorators(UseGuards(JwtAuthGuard, SuspensionGuard), ApiBearerAuth());
}
