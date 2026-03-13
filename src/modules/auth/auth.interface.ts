import { UserWithoutPassword } from '../user/user.interface';
import { AuthRequest } from './auth.request.dto';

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
}

export interface ITokenContext {
  user: UserWithoutPassword | null;
  accessToken?: string;
  refreshToken?: string;
  crsfToken?: string;
  sessionId?: string;
  deviceId: string;
  authRequest: AuthRequest;
}

export interface ISessionData {
  userId: number;
  deviceId: string;
  isRevoked: boolean;
  refreshToken: string;
  crsfToken: string;
  createdAt: number;
  updatedAt: number;
  wasUsed: boolean;
  expiresAt: number;
}
