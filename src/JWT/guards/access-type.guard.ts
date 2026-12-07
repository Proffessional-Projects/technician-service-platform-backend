import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { ACCESS_KEY, TokenAccess } from 'src/constants/config';

@Injectable()
export class AccessTypeGuard implements CanActivate {
  constructor(private reflector: Reflector) {}
  canActivate(context: ExecutionContext): boolean | Observable<boolean> {
    const routeAccessType = this.reflector.get<TokenAccess>(ACCESS_KEY, context.getHandler()) || '';
    const controllerAccessType =
      this.reflector.get<TokenAccess>(ACCESS_KEY, context.getClass()) || '';

    if (!routeAccessType && !controllerAccessType) return true;

    const { user } = context.switchToHttp().getRequest();
    return user.access === routeAccessType || user.access === controllerAccessType;
  }
}
