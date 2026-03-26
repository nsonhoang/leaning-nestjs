import { Request } from 'express';
import { UserWithoutPassword } from '../user/user/user.interface';
import { AuthRequest } from './dto/auth.request.dto';
import { User } from 'generated/prisma/client';

export interface ILoginResponse {
  accessToken: string;
  expiresAt: number;
  tokenType: string;
  crsfToken: string;
}

export interface IJwtPayload {
  sub: string;
  exp: number;
  iat: number;
  guard: string;
}

export interface ITokenContext {
  user: UserWithoutPassword | null;
  accessToken?: string;
  refreshToken?: string;
  crsfToken?: string;
  sessionId?: string;
  deviceId: string;
  authRequest: AuthRequest;
  guard: string;
  session?: ISessionData | null;
  userSession?: string[];
  request?: Request;
}

export interface ISessionData {
  userId: number;
  deviceId: string;
  isRevoked: boolean;
  refreshToken: string;
  crsfToken: string;
  createdAt: number;

  wasUsed: boolean;
  expiresAt: number;
  lastUsed: number;
}
export interface IForgotPasswordRequest {
  email: string;
  user?: User;
  resetToken?: string;
  hashedToken?: string;
  expiresAt?: Date;
}
