/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-unsafe-call */
import {
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthRequest } from './auth.request.dto';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import { UserWithoutPassword } from '../user/user.interface';
import { IJwtPayload, ILoginResponse, ITokenContext } from './auth.interface';
import { JwtService } from '@nestjs/jwt';
import { use } from 'passport';
import e, { Request } from 'express';
import { randomBytes } from 'crypto';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';

@Injectable()
export class AuthService {
  // private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
  ) {}

  // async authenticate(authRequest: AuthRequest, request: Request): Promise<ILoginResponse> {
  //   try {
  //     return await this.createContextAuth(authRequest, request)
  //     .then(context=>this.validateUser(context))
  //     .then(context=>this.revokeExistingDeviceSession(context))
  //   } catch (error) {
  //     if (error instanceof Error) {
  //       this.logger.error(
  //         'lỗi trong quá trình xác thực: ',
  //         error.message,
  //         error.stack,
  //       );
  //     }
  //     if (error instanceof UnauthorizedException) {
  //      throw error
  //     }
  //     throw new InternalServerErrorException('Lỗi không xác định');
  //   }
  // }

  // private async createContextAuth(authRequest: AuthRequest, request: Request): Promise<ITokenContext> {
  //   return Promise.resolve({
  //     authRequest,
  //     user: null,
  //     device: this.generateDeviceId(request),
  //   });
  // }

  // private  generateDeviceId(request: Request): string {
  //   const userAgent = request.headers['user-agent'] || "unknown";
  //   const ip = request.ip || "unknown";

  //   return Buffer.from(`${userAgent}-${ip}`).toString('base64');
  // }

  // private async revokeExistingDeviceSession(context: ITokenContext): Promise<ITokenContext> {
  //   const {user, deviceId}=context
  //   if(!user || !deviceId) return context

  // }
  async authenticate(request: AuthRequest): Promise<ILoginResponse> {
    const user = await this.validateUser(request.email, request.password);
    if (!user) {
      throw new UnauthorizedException('Mật khẩu không chính xác');
    }
    const payload = { sub: user.id };

    const accessToken = this.jwtService.sign(payload);
    const refreshToken = randomBytes(32).toString('hex');
    const crsfToken = randomBytes(32).toString('hex');

    const refreshTokenCacheData: { userId: number; expiresAt: number } = {
      userId: user.id,
      expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
    };

    await this.cacheManager.set(
      `refresh_token:${refreshToken}:`,
      refreshTokenCacheData,
      30 * 24 * 60 * 60,
    );

    return this.authResponse(accessToken, crsfToken);
  }
  authResponse(accessToken: string, crsfToken: string): ILoginResponse {
    const decode = this.jwtService.decode<IJwtPayload>(accessToken);
    if (!decode || !('exp' in decode) || typeof decode.exp !== 'number') {
      throw new InternalServerErrorException('Invalid access token');
    }
    const expiresAt = decode.exp - Math.floor(Date.now() / 1000); // Convert to milliseconds
    return {
      accessToken: accessToken,
      expiresAt: expiresAt,
      crsfToken: crsfToken,
      tokenType: 'Bearer',
    };
  }
  async validateUser(
    email: string,
    password: string,
  ): Promise<UserWithoutPassword | null> {
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return null;
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
    const isPassword = await bcrypt.compare(password, user.password);

    if (!isPassword) {
      return null;
    }

    const { password: _, ...result } = user;

    return result;
  }
}
