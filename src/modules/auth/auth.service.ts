/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-unsafe-call */
import { Injectable } from '@nestjs/common';
import { AuthRequest } from './auth.request.dto';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import { UserWithoutPassword } from '../user/user.interface';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}
  authenticate(request: AuthRequest): string {
    console.log(request);
    return 'Hello Auth!';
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
    console.log('Password comparison result:', isPassword);

    if (!isPassword) {
      return null;
    }

    const { password: _, ...result } = user;
    return result;
  }
}
