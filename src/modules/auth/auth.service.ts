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
import {
  IJwtPayload,
  ILoginResponse,
  ISessionData,
  ITokenContext,
} from './auth.interface';
import { JwtService } from '@nestjs/jwt';
import { use } from 'passport';
import e, { Request, Response } from 'express';
import { randomBytes } from 'crypto';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { ExceptionHandler } from 'src/utils/exception-handler.ultils';
import { UserService } from '../user/user.service';
import { User } from 'generated/prisma/client';

const ACCESS_TOKEN_LIFETIME = 15 * 60 * 1000; // 15 minutes
const REFRESH_TOKEN_LIFETIME = 30 * 24 * 60 * 60 * 1000; // 30 days
const MAX_SESSION_PER_USER = 5;
const REFRESH_TOKEN_COOKIE_NAME = 'nestJs_Refresh_Token';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly userService: UserService,

    @Inject(CACHE_MANAGER) private cacheManager: Cache,
  ) {}

  async authenticate(
    authRequest: AuthRequest,
    request: Request,
    guard: string,
    response: Response,
  ): Promise<ILoginResponse> {
    try {
      return await this.createContextAuth(authRequest, request, guard)
        .then((context) => this.validateUser(context))
        .then((context) => this.revokeExistingDeviceSession(context))
        .then((context) => this.generateAccessToken(context))
        .then((context) => this.generateRefreshToken(context))
        .then((context) => this.generateCrfsToken(context))
        .then((context) => this.saveSession(context))
        .then((context) => this.authResponse(context, response));
    } catch (error) {
      return ExceptionHandler.error(error, this.logger);
    }
  }

  private async createContextAuth(
    authRequest: AuthRequest,
    request: Request,
    guard: string,
  ): Promise<ITokenContext> {
    return Promise.resolve({
      authRequest,
      user: null,
      deviceId: this.generateDeviceId(request),
      guard: guard,
    });
  }

  private generateDeviceId(request: Request): string {
    const userAgent = request.headers['user-agent'] || 'unknown';
    const ip = request.ip || 'unknown';

    return Buffer.from(`${userAgent}-${ip}`).toString('base64');
  }

  private async revokeExistingDeviceSession(
    context: ITokenContext,
  ): Promise<ITokenContext> {
    const { user, deviceId } = context;
    if (!user || !deviceId) return context;
    try {
      const userSessions: string[] =
        (await this.cacheManager.get(
          `user:${user.id}:sessions:${context.guard}`,
        )) || [];
      let updateSession = [...userSessions];
      for (let i = 0; i < userSessions.length; i++) {
        const sessionId = userSessions[i];
        const session: ISessionData | undefined = await this.cacheManager.get(
          `session:${sessionId}:${context.guard}`,
        );
        if (session && session.deviceId === deviceId) {
          session.isRevoked = true;
          await this.cacheManager.set(
            `session:${sessionId}:${context.guard}`,
            session,
          ); // Giữ lại thông tin session đã bị thu hồi trong cache để kiểm tra sau này
          updateSession = updateSession.filter((id) => id !== sessionId);
          this.logger.log(
            `Đã thu hồi phiên làm việc: ${sessionId} trên thiết bị: ${deviceId}`,
          );
        }
      }
      if (updateSession.length !== userSessions.length) {
        await this.cacheManager.set(
          `user:${user.id}:sessions:${context.guard}`,
          updateSession,
        );
      }
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(
          'lỗi trong quá trình xác thực: ',
          error.message,
          error.stack,
        );
      }
    }
    return context;
  }
  private async generateAccessToken(
    context: ITokenContext,
  ): Promise<ITokenContext> {
    if (!context.user) {
      throw new Error('Khong co thong tin nguoi dung trong Context');
    }
    const payload = { sub: context.user?.id, guard: context.guard };
    context.accessToken = await this.jwtService.signAsync(payload);
    return context;
  }
  private async generateRefreshToken(
    context: ITokenContext,
  ): Promise<ITokenContext> {
    context.refreshToken = randomBytes(32).toString('hex');
    return Promise.resolve(context);
  }
  private async generateCrfsToken(
    context: ITokenContext,
  ): Promise<ITokenContext> {
    context.crsfToken = randomBytes(32).toString('hex');
    return Promise.resolve(context);
  }
  private async saveSession(context: ITokenContext): Promise<ITokenContext> {
    const { user, deviceId, refreshToken, crsfToken } = context;
    if (!user || !deviceId || !refreshToken || !crsfToken) {
      throw new Error('TThiếu thông tin người dùng trong Context');
    }
    const sessionId = randomBytes(32).toString('hex');
    const sessionData: ISessionData = {
      userId: user.id,
      deviceId: deviceId,
      isRevoked: false,
      refreshToken: refreshToken,
      crsfToken: crsfToken,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      wasUsed: false,
      expiresAt: Date.now() + REFRESH_TOKEN_LIFETIME,
    };
    const userSessions: string[] =
      (await this.cacheManager.get(
        `user:${user.id}:sessions:${context.guard}`,
      )) ?? [];
    if (userSessions.length >= MAX_SESSION_PER_USER) {
      await this.removeOldestSession(user.id, userSessions, context);
    }
    await Promise.all([
      this.cacheManager.set(
        `session:${sessionId}:${context.guard}`,
        sessionData,
        REFRESH_TOKEN_LIFETIME,
      ),
      this.cacheManager.set(
        `refresh_token:${refreshToken}:${context.guard}`,
        sessionId,
        REFRESH_TOKEN_LIFETIME,
      ),
      this.cacheManager.set(`user:${user.id}:sessions:${context.guard}`, [
        ...userSessions,
        sessionId,
      ]),
    ]);
    context.sessionId = sessionId;
    return context;
  }
  private async removeOldestSession(
    userId: number,
    userSessions: string[],
    context: ITokenContext,
  ): Promise<void> {
    let oldestSessionId: string | null = null;
    let oldestTimestamp = Infinity;
    for (const sessionId of userSessions) {
      const session: ISessionData | undefined = await this.cacheManager.get(
        `session:${sessionId}:${context.guard}`,
      );
      if (session && session.createdAt < oldestTimestamp) {
        oldestTimestamp = session.createdAt;
        oldestSessionId = sessionId;
      }
    }
    if (oldestSessionId) {
      const oldestSession: ISessionData | undefined =
        await this.cacheManager.get(
          `session:${oldestSessionId}:${context.guard}`,
        );
      if (oldestSession) {
        oldestSession.isRevoked = true;
        await this.cacheManager.set(
          `session:${oldestSessionId}:${context.guard}`,
          oldestSession,
        );
        await this.cacheManager.set(
          `user:${userId}:sessions:${context.guard}`,
          userSessions.filter((id) => id !== oldestSessionId),
        );
      } else {
        this.logger.warn(
          `Không tìm thấy phiên làm việc cũ để thu hồi: ${oldestSessionId}`,
        );
      }
    }
  }
  // async authenticate(request: AuthRequest): Promise<ILoginResponse> {
  //   const user = await this.validateUser(request.email, request.password);
  //   if (!user) {
  //     throw new UnauthorizedException('Mật khẩu không chính xác');
  //   }
  //   const payload = { sub: user.id };

  //   const accessToken = this.jwtService.sign(payload);
  //   const refreshToken = randomBytes(32).toString('hex');
  //   const crsfToken = randomBytes(32).toString('hex');

  //   const refreshTokenCacheData: { userId: number; expiresAt: number } = {
  //     userId: user.id,
  //     expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
  //   };

  //   await this.cacheManager.set(
  //     `refresh_token:${refreshToken}:`,
  //     refreshTokenCacheData,
  //     30 * 24 * 60 * 60,
  //   );

  //   return this.authResponse(accessToken, crsfToken);
  // }
  authResponse(
    context: ITokenContext,
    response: Response,
  ): Promise<ILoginResponse> {
    const { accessToken, crsfToken } = context;
    if (!accessToken || !crsfToken) {
      throw new Error('Thiếu thông tin access token hoặc crsf token');
    }
    const decode = this.jwtService.decode<IJwtPayload>(accessToken);
    if (!decode || !('exp' in decode) || typeof decode.exp !== 'number') {
      throw new InternalServerErrorException('Invalid access token');
    }
    const expiresAt = decode.exp - Math.floor(Date.now() / 1000); // Convert to milliseconds

    response.cookie(REFRESH_TOKEN_COOKIE_NAME, context.refreshToken, {
      httpOnly: true,
      secure: false, // Set to true in production with HTTPS
      sameSite: 'lax',
      maxAge: REFRESH_TOKEN_LIFETIME * 1000,
      path: '/v1/auth/refresh',
    });
    return Promise.resolve({
      accessToken,
      expiresAt,
      crsfToken,
      tokenType: 'Bearer',
    });
  }
  async validateUser(context: ITokenContext): Promise<ITokenContext> {
    const { password, email } = context.authRequest;
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new UnauthorizedException('Người dùng không tồn tại');
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
    const isPassword = await bcrypt.compare(password, user.password);

    if (!isPassword) {
      throw new UnauthorizedException('Mật khẩu không chính xác');
    }

    const { password: _, ...userWithoutPassword } = user;
    context.user = userWithoutPassword;
    return context;
  }
  async refreshToken(
    request: Request,
    guard: string,
    response: Response,
  ): Promise<ILoginResponse> {
    try {
      const refreshTokenCookie: string | undefined = (await request.cookies[
        REFRESH_TOKEN_COOKIE_NAME
      ]) as string | undefined;
      const crsfToken = request.headers['x-crsf-token'] as string;
      const context: ITokenContext = {
        refreshToken: refreshTokenCookie,
        crsfToken: crsfToken,
        guard: guard,
        authRequest: {} as AuthRequest,
        user: null,
        deviceId: '',
      };

      return Promise.resolve(context)
        .then((context) => this.checkSession(context))
        .then((context) => this.generateAccessToken(context))
        .then((context) => this.generateRefreshToken(context))
        .then((context) => this.generateCrfsToken(context))
        .then((context) => this.saveSession(context))
        .then((context) => this.authResponse(context, response));
    } catch (error) {
      console.error('Error refreshing token:', error);
      return ExceptionHandler.error(error, this.logger);
    }
  }

  private async checkSession(context: ITokenContext) {
    if (!context.crsfToken || !context.refreshToken) {
      throw new UnauthorizedException('Thiếu refresh token hoặc csfr token');
    }
    const sessionId = (await this.cacheManager.get(
      `refresh_token:${context.refreshToken}:${context.guard}`,
    )) as string;

    if (!sessionId) {
      throw new UnauthorizedException(
        'Refresh token không hợp lệ hoặc đã hết hạn',
      );
    }
    const session: ISessionData | undefined = await this.cacheManager.get(
      // eslint-disable-next-line @typescript-eslint/no-base-to-string, @typescript-eslint/restrict-template-expressions
      `session:${sessionId}:${context.guard}`,
    );
    if (!session) {
      throw new UnauthorizedException('Khoong tim thay thong tiin cua phien');
    }
    if (session.crsfToken !== context.crsfToken) {
      throw new UnauthorizedException('CRSF token không hợp lệ');
    }
    if (session.isRevoked && session.wasUsed) {
      throw new UnauthorizedException(
        'Refresh token đã được sử dụng lại, vô hiệu quá phiên',
      );
    }
    if (session.expiresAt < Date.now()) {
      throw new UnauthorizedException('Refresh token đã hết hạn');
    }
    const user: User = (await this.userService.show(session.userId))!;
    session.wasUsed = true;
    // session.lastUsedAt = Date.now();cái này kh bt lòi ra từ khi nào
    await this.cacheManager.set(
      `session:${sessionId}:${context.guard}`,
      session,
    );
    context.user = user;
    context.deviceId = session.deviceId;
    context.sessionId = sessionId;

    return context;
  }
}
