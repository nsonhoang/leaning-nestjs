/* eslint-disable @typescript-eslint/no-unused-vars */
import {
  ExecutionContext,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { Observable } from 'rxjs';
import { common } from 'src/config/constant';

const GUARD_KEY = common.admin;

export interface IRequestWithGuardType extends Request {
  GuardType: string | string[];
}
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }
  canActivate(
    context: ExecutionContext,
  ): boolean | Promise<boolean> | Observable<boolean> {
    const requireGuard = this.reflector.getAllAndOverride<string | string[]>(
      GUARD_KEY,
      [context.getHandler(), context.getClass()],
    );

    const request = context.switchToHttp().getRequest<IRequestWithGuardType>();
    request.GuardType = requireGuard;
    return super.canActivate(context);
  }
  handleRequest<TUser = any>(
    err: any,
    user: any,
    info: any,
    context: ExecutionContext,
    status?: any,
  ): TUser {
    if (err || !user) {
      if (err instanceof Error) {
        throw err;
      } else {
        throw new UnauthorizedException('Token không hợp lệ hoặc đã hết hạn');
      }
    }
    if (!user) {
      throw new UnauthorizedException('Token không hợp lệ hoặc đã hết hạn');
    }

    return user as TUser;
  }
}
export const GuardType = (guard: string | string[]) =>
  SetMetadata(GUARD_KEY, guard);
