import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { Observable } from 'rxjs';
import { ROLE_KEY } from 'src/common/decorators/role.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}
  canActivate(context: ExecutionContext): boolean | Observable<boolean> {
    const routeRoles = this.reflector.get<Role[]>(ROLE_KEY, context.getHandler()) || [];
    const controllerRoles = this.reflector.get<Role[]>(ROLE_KEY, context.getClass()) || [];

    const requiredRoles = [...new Set([...routeRoles, ...controllerRoles])];

    if (!requiredRoles || requiredRoles.length === 0) return true;

    const { user } = context.switchToHttp().getRequest();

    return requiredRoles.some((role) => user.role === role);
  }
}
