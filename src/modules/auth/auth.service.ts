/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-unsafe-call */
import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthRequest } from './dto/auth.request.dto';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import { UserWithoutPassword } from '../user/user/user.interface';
import {
  IForgotPasswordRequest,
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
import { type Cache } from 'cache-manager';
import { ExceptionHandler } from 'src/utils/exception-handler.ultils';
import { UserService } from '../user/user/user.service';
import { User } from 'generated/prisma/client';
import { ForgotPasswordRequest } from './dto/forgot-password.request.dto';
import { MailService } from '../mail/mail.service';
import * as crypto from 'crypto';
import { QueueService } from '../queue/queue.service';

const ACCESS_TOKEN_LIFETIME = 15 * 60 * 1000; // 15 minutes
const REFRESH_TOKEN_LIFETIME = 30 * 24 * 60 * 60 * 1000; // 30 days
const MAX_SESSION_PER_USER = 5;
const REFRESH_TOKEN_COOKIE_NAME = 'nestJs_Refresh_Token';
const PASSWORD_RESET_MAX_ATTEMPTS = 3;
const PASSWORD_RESET_WINDOW = 60 * 60 * 1000;
const PASSWORD_RESET_LOCKOUT = 24 * 60 * 60 * 1000;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly userService: UserService,
    private readonly mailService: MailService,
    private readonly queueService: QueueService,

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

    const expiresInSeconds = Math.floor(ACCESS_TOKEN_LIFETIME / 1000);
    context.accessToken = await this.jwtService.signAsync(payload, {
      expiresIn: `${expiresInSeconds}s`,
    });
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
      lastUsed: Date.now(),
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
      maxAge: REFRESH_TOKEN_LIFETIME * 1000, // Convert to milliseconds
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
        .then((context) => this.checkSessionExpiration(context))
        .then((context) => this.getUser(context))
        .then((context) => this.markSessionAsUsed(context))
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

    context.deviceId = session.deviceId;
    context.sessionId = sessionId;

    return context;
  }

  private async checkSessionExpiration(
    context: ITokenContext,
  ): Promise<ITokenContext> {
    if (!context.session) {
      throw new UnauthorizedException('Không tìm thấy session trong context');
    }
    if (context.session.expiresAt < Date.now()) {
      throw new UnauthorizedException('Refresh token đã hết hạn');
    }
    return Promise.resolve(context);
  }

  private async getUser(context: ITokenContext): Promise<ITokenContext> {
    if (!context.session) {
      throw new UnauthorizedException('Không tìm thấy session trong context');
    }
    const user: User = (await this.userService.findById(
      context.session.userId,
    ))!;
    console.log('context.user', context.user);
    context.user = user;
    return context;
  }

  private async markSessionAsUsed(
    context: ITokenContext,
  ): Promise<ITokenContext> {
    if (!context.session) {
      throw new UnauthorizedException('Không tìm thấy session trong context');
    }
    context.session.wasUsed = true;
    // context.session.lastUsedAt = Date.now();cái này kh bt lòi ra từ khi nào
    await this.cacheManager.set(
      `session:${context.sessionId}:${context.guard}`,
      context.session,
    );

    return context;
  }

  async logout(
    request: Request,
    guard: string,
    response: Response,
  ): Promise<void> {
    try {
      const context: ITokenContext = {
        guard: guard,
        deviceId: this.generateDeviceId(request),
        authRequest: {} as AuthRequest,
        user: null,
        request: request,
      };
      const auth = request.user as { userId: number | string };
      if (!auth.userId) {
        throw new UnauthorizedException('Không xác định được người dùng');
      }
      context.user = await this.userService.findById(auth.userId);

      await Promise.resolve(context)
        .then((context) => this.findUserSessions(context))
        .then((context) => this.findDeviceToken(context))
        .then((context) => this.revokeSession(context))
        .then((context) => this.removeSessionFromUser(context))
        .then((context) => this.clearRefreshTokenCookie(context, response))
        .then((context) => this.addTokenToBlackList(context));
    } catch (error) {
      this.logger.error(
        `có vấn đề xáy ra trong quá trình đăng xuất người dùng: ${error instanceof Error ? error.message : 'không xác định'} stack: ${error instanceof Error ? error.stack : 'không xác định'}`,
      );
      response.cookie(REFRESH_TOKEN_COOKIE_NAME, {
        httpOnly: true,
        secure: false, // Set to true in production with HTTPS
        sameSite: 'lax',
        maxAge: 0,
        path: '/v1/auth/refresh',
      });
      throw new UnauthorizedException(
        'Đã xảy ra lỗi trong quá trình đăng xuất',
      );
    }
  }
  private async findUserSessions(
    context: ITokenContext,
  ): Promise<ITokenContext> {
    if (!context.user) {
      throw new UnauthorizedException(
        'Không tìm thấy người dùng trong context',
      );
    }
    const userSession: string[] | null =
      (await this.cacheManager.get(
        `user:${context.user.id}:sessions:${context.guard}`,
      )) || [];
    context.userSession = userSession;

    return context;
  }
  private async findDeviceToken(
    context: ITokenContext,
  ): Promise<ITokenContext> {
    if (!context.deviceId || !context.userSession) {
      throw new UnauthorizedException(
        'thieeus thoong tin session cua user vaf thong tin thiets bij',
      );
    }

    for (const sessionId of context.userSession) {
      const session: ISessionData | null =
        (await this.cacheManager.get(
          `session:${sessionId}:${context.guard}`,
        )) || null;
      if (session && session.deviceId === context.deviceId) {
        context.sessionId = sessionId;
        context.session = session;
        break;
      }
    }
    if (!context.sessionId || !context.session) {
      throw new UnauthorizedException(
        'Không tìm thấy phiên làm việc phù hợp với thiết bị',
      );
    }
    return context;
  }
  private async revokeSession(context: ITokenContext): Promise<ITokenContext> {
    if (!context.sessionId || !context.session) {
      return context;
    }
    context.session.isRevoked = true;
    await this.cacheManager.set(
      `session:${context.sessionId}:${context.guard}`,
      context.session,
    );
    await this.cacheManager.del(
      `refresh_token:${context.session.refreshToken}:${context.guard}`,
    );
    this.logger.log(
      `Đã thu hồi phiên làm việc: ${context.sessionId} của người dùng ${context.user?.id} trên thiết bị ${context.deviceId}`,
    );
    return context;
  }
  private async removeSessionFromUser(
    context: ITokenContext,
  ): Promise<ITokenContext> {
    if (!context.user) {
      throw new UnauthorizedException('Không xác định user hợp lệ');
    }

    if (!context.sessionId) {
      return context;
    }
    const updateSession =
      context.userSession?.filter((id) => id !== context.sessionId) || [];
    await this.cacheManager.set(
      `user:${context.user.id}:sessions:${context.guard}`,
      updateSession,
    );
    this.logger.log(
      `Đã cập nhật danh sách của phiên người dùng ${context.user.id} trên thiết bị ${context.deviceId}`,
    );
    return context;
  }
  private async clearRefreshTokenCookie(
    context: ITokenContext,
    response: Response,
  ): Promise<ITokenContext> {
    response.cookie(REFRESH_TOKEN_COOKIE_NAME, '', {
      httpOnly: true,
      secure: false, // Set to true in production with HTTPS
      sameSite: 'lax',
      maxAge: 0,
      path: '/v1/auth/refresh',
    });
    return Promise.resolve(context);
  }
  private async addTokenToBlackList(
    context: ITokenContext,
  ): Promise<ITokenContext> {
    const authHeader = context.request?.headers?.authorization;

    if (!authHeader) {
      return context;
    }

    const token = authHeader.substring(7);

    try {
      const payload = this.jwtService.verify<IJwtPayload>(token);
      if (!payload || !payload.exp) {
        this.logger.error('Không thể decode token hoặc token không có exp');
        return context;
      }

      const now = Math.floor(Date.now() / 1000);
      console.log('exp:', payload.exp);
      console.log('now:', now);
      const ttl = payload.exp - now;
      console.log('ttl:', ttl);

      if (ttl > 0) {
        const result = await this.cacheManager.set(
          `blacklist:token:${token}`,
          true,
          ttl * 1000,
        );
        if (result) {
          console.log(`result: ${result}`);
          this.logger.log(
            `Đã thêm token vào blacklist ${token} với TTL: ${ttl} giây`,
          );
          const check: any = await this.cacheManager.get(
            `blacklist:token:${token}`,
          );
          this.logger.log(`CHECK MEMORY: ${check}`);
        }
      }
    } catch (error) {
      this.logger.error('Lỗi khi thêm token vào blacklist', error);
    }
    return context;
  }
  async forgotPassword(
    forgotPasswordRequest: ForgotPasswordRequest,
    request: Request,
    response: Response,
  ): Promise<{ message: string }> {
    try {
      const context = {
        email: forgotPasswordRequest.email,
      };

      return await Promise.resolve(context)
        .then((context) => this.checkPasswordResetRateLimit(context))
        .then((context) => this.checkEmailExists(context))
        .then((context) => this.generateResetToken(context))
        .then((context) => this.saveResetToken(context))
        .then((context) => this.sendResetEmail(context))
        .then((context) => this.getResponse(context));
    } catch (error) {
      this.logger.error('Lỗi khi gửi email đặt lại mật khẩu', error);
      throw new InternalServerErrorException(
        'Lỗi khi gửi email đặt lại mật khẩu',
      );
    }
  }

  private async checkPasswordResetRateLimit(
    context: IForgotPasswordRequest,
  ): Promise<IForgotPasswordRequest> {
    const emailCacheKey = `password_reset:email:${context.email}`;

    const emailLocked = await this.cacheManager.get<boolean>(
      `${emailCacheKey}:locked`,
    );
    if (emailLocked) {
      this.logger.warn(
        `Email ${context.email} đã bị khóa do quá nhiều yêu cầu`,
      );
      throw new InternalServerErrorException(
        'Quá nhiều yêu cầu đặt lại mật khẩu. Hãy thử lại sau 24h ',
      );
    }
    const emailAttempts =
      (await this.cacheManager.get<number>(emailCacheKey)) || 0;
    const newEmailAttempts = emailAttempts + 1;

    await this.cacheManager.set(
      emailCacheKey,
      newEmailAttempts,
      PASSWORD_RESET_WINDOW * 1000,
    );
    if (newEmailAttempts > PASSWORD_RESET_MAX_ATTEMPTS) {
      this.logger.warn(
        `Email ${context.email} đã vượt quá số lần yêu cầu đặt lại mật khẩu`,
      );
      await this.cacheManager.set(
        `${emailCacheKey}:locked`,
        true,
        PASSWORD_RESET_LOCKOUT * 1000,
      );
      throw new InternalServerErrorException(
        'Quá nhiều yêu cầu đặt lại mật khẩu. Hãy thử lại sau 24h ',
      );
    }
    return context;
  }

  private async checkEmailExists(
    context: IForgotPasswordRequest,
  ): Promise<IForgotPasswordRequest> {
    const user = await this.userService.findByEmail(context.email);

    if (!user) {
      throw new NotFoundException('Người dùng không tồn tại');
    }

    context.user = user;
    return context;
  }
  private async generateResetToken(
    context: IForgotPasswordRequest,
  ): Promise<IForgotPasswordRequest> {
    if (!context.user) {
      throw new UnauthorizedException('Người dùng không hợp lệ');
    }
    const resetToken = randomBytes(32).toString('hex');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
    const hashedToken: string = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest(`hex`);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // Token hết hạn sau 1 giờ

    context.resetToken = resetToken;
    context.hashedToken = hashedToken;
    context.expiresAt = expiresAt;

    return Promise.resolve(context);
  }

  private async saveResetToken(
    context: IForgotPasswordRequest,
  ): Promise<IForgotPasswordRequest> {
    try {
      if (!context.user || !context.hashedToken || !context.resetToken)
        return context;
      await this.userService.save(
        {
          passwordResetToken: context.hashedToken,
          passwordResetExpiresAt: context.expiresAt,
        },
        context.user.id,
      );

      this.logger.log(
        `Đã lưu token đặt lại mật khẩu cho người dùng ${context.user.id}`,
      );
      return context;
    } catch (error) {
      this.logger.error(
        `Lỗi khi lưu token đặt lại mật khẩu: ${error instanceof Error ? error.message : 'không xác định'}`,
      );
      throw new InternalServerErrorException(
        'Lỗi khi lưu token đặt lại mật khẩu',
      );
    }
  }
  private async sendResetEmail(
    context: IForgotPasswordRequest,
  ): Promise<IForgotPasswordRequest> {
    try {
      if (!context.resetToken) {
        throw new BadRequestException('Tọa mã rết mật khẩu không thành coong');
      }

      await this.queueService.addJob<{ email: string; token: string }>(
        'send-reset-email',
        {
          email: context.email,
          token: context.resetToken,
        },
        undefined,
      );

      // await this.mailService.sendForgotResetEmail(
      //   context.email,
      //   context.resetToken,
      // );
      this.logger.log(
        `ĐÃ THÊM EMAIL VÀO HÀNG ĐỢI AUTH SERVICE  ${context.email}`,
      );
      return context;
    } catch (error) {
      this.logger.error(
        `Lỗi khi gửi email đặt lại mật khẩu: ${error instanceof Error ? error.message : 'không xác định'}`,
      );
      throw new InternalServerErrorException(
        'Lỗi khi gửi email đặt lại mật khẩu',
      );
    }
  }
  private getResponse(context: IForgotPasswordRequest): { message: string } {
    if (context.hashedToken) delete context.hashedToken;
    if (context.resetToken) delete context.resetToken;
    return { message: `Đã gửi email đặt lại mật khẩu ${context.email}` };
  }
  async verifyResetToken(token: string): Promise<{ message: string }> {
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const user = await this.userService.findResetToken(hashedToken);
    console.log('User found:', user);

    if (!user) {
      throw new BadRequestException('Token không hợp lệ hoặc đã hết hạn');
    }

    return Promise.resolve({ message: 'Verify Reset token thành công' });
  }
  async resetPassword(
    token: string,
    password: string,
  ): Promise<{ message: string }> {
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const user = await this.userService.findResetToken(hashedToken);
    if (!user) {
      throw new BadRequestException('Token không hợp lệ hoặc đã hết hạn');
    }
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment
    const hashedPassword: string = await bcrypt.hash(password, 10);
    const payload = {
      password: hashedPassword,
      passwordResetToken: null,
      passwordResetExpiresAt: null,
    };

    await this.userService.save(payload, user.id);

    return Promise.resolve({
      message: 'Reset password thành công thử đăng nhập lại',
    });
  }
}
