import { Injectable } from '@nestjs/common';
import { UserRepository } from './user.repository';
import { JwtService } from '@nestjs/jwt';
import { BaseService } from 'src/common/bases/base.service';
import { User } from 'generated/prisma/client';

@Injectable()
export class UserService extends BaseService<UserRepository, User, number> {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly jwtService: JwtService,
  ) {
    super(userRepository);
  }
  //   async getMe();
  async;
}
