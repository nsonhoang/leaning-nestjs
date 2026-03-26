import { Injectable } from '@nestjs/common';
import { UserRepository } from './user.repository';
import { JwtService } from '@nestjs/jwt';
import { BaseService } from 'src/common/bases/base.service';
import { User } from 'generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { UserWithoutPassword } from './user.interface';
import { UserResponseDto } from './dto/user.response.dto';

@Injectable()
export class UserService extends BaseService<
  UserRepository,
  User,
  UserResponseDto
> {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly jwtService: JwtService,
    prismaService: PrismaService, // Inject PrismaService
  ) {
    super(userRepository, prismaService, UserResponseDto); // Truyền cả 2 tham số cho super()
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.userRepository.findByField('email', email);
  }
  async findResetToken(token: string): Promise<User | null> {
    return this.userRepository.isValidResetToken(token);
  }
}
