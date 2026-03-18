import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';

import { jwtConstants } from './auth.constant';
import { IJwtPayload } from './auth.interface';
import { PrismaService } from '../prisma/prisma.service';
import { UserService } from '../user/user.service';
import { IRequestWithGuardType } from 'src/common/guards/jwt-auth.guard';
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly prisma: PrismaService,
    private readonly userService: UserService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: jwtConstants.secret,
      passReqToCallback: true,
    });
  }

  async validate(request: IRequestWithGuardType, payload: IJwtPayload) {
    console.log(request.GuardType);
    console.log(payload.guard);

    if (request.GuardType !== payload.guard) {
      throw new UnauthorizedException('Guard không hợp lệ');
    }

    const user = await this.userService.show(payload.sub);

    if (!user) {
      throw new UnauthorizedException('Không tìm thấy bản ghi hợp lệ');
    }

    return { userId: payload.sub, guard: payload.guard };
  }
}
