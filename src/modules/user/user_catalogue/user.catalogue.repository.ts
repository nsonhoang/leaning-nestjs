import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { BaseRepository } from 'src/repositories/base.repository';
import { UserCatalogue } from 'generated/prisma/client';

@Injectable()
export class UserCatalogueRepository extends BaseRepository<
  PrismaService['userCatalogue'], // T: delegate (model Prisma)
  UserCatalogue // TModel: kiểu dữ liệu user
> {
  constructor(protected readonly prisma: PrismaService) {
    super(prisma.userCatalogue); // truyền đúng delegate vào BaseRepository
  }
}
