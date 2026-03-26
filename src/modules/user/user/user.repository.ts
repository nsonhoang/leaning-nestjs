import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { BaseRepository } from 'src/repositories/base.repository';
import { User } from 'generated/prisma/browser';

@Injectable()
export class UserRepository extends BaseRepository<
  PrismaService['user'], // T: delegate (model Prisma)
  User // TModel: kiểu dữ liệu user
> {
  constructor(protected readonly prisma: PrismaService) {
    super(prisma.user); // truyền đúng delegate vào BaseRepository
  }

  async isValidResetToken(token: string): Promise<User | null> {
    const model = await this.model.findFirstOrThrow({
      where: {
        passwordResetToken: token,
        passwordResetExpiresAt: { gt: new Date() },
      },
    });
    return model;
  }
}
