import {
  Injectable, CanActivate, ExecutionContext
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { intersection } from 'lodash';
import { STATUS } from 'src/kernel/constants';
import { AuthService } from '../services';

@Injectable()
export class RoleGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService
  ) { }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const roles = this.reflector.get<string[]>('roles', context.getHandler());
    if (!roles) {
      return true;
    }
    const request = context.switchToHttp().getRequest();
    const token = request.headers.authorization || request.query.Authorization;
    if (!token) return false;
    const decodedTokens = await this.authService.verifySession(token);
    if (!decodedTokens) {
      return false;
    }
    const user = request.user || await this.authService.getSourceFromAuthSession({
      source: decodedTokens.source,
      sourceId: decodedTokens.sourceId
    });
    if (!user || user.status !== STATUS.ACTIVE) {
      return false;
    }
    if (!request.user) request.user = user;
    request.authUser = request.authUser || decodedTokens;
    if (!request.jwToken) request.jwToken = token;
    if (!user.roles && roles.includes('performer')) {
      return true;
    }
    const diff = intersection(user.roles, roles);
    return diff.length > 0;
  }
}
