import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { SKIP_SUSPENSION_CHECK } from '../decorators/skip-suspension-check.decorator';

@Injectable()
export class SuspensionGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const skipSuspensionCheck = this.reflector.get<boolean>(
      SKIP_SUSPENSION_CHECK,
      context.getHandler(),
    );

    if (skipSuspensionCheck) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      return true; // Let authentication guard handle this
    }

    if (user.isSuspended) {
      throw new ForbiddenException(
        'Your account has been suspended. Please contact support for assistance.',
      );
    }

    return true;
  }
}
