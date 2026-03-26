/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-unsafe-call */
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { UserCatalogue } from 'generated/prisma/client';
import { BaseService } from 'src/common/bases/base.service';
import { PrismaService } from 'src/modules/prisma/prisma.service';
import { UserCatalogueRepository } from './user.catalogue.repository';
import { UserCatalogueResponseDto } from './dto/user.catologue.response.dto';

@Injectable()
export class UserCatalogueService extends BaseService<
  UserCatalogueRepository,
  UserCatalogue,
  UserCatalogueResponseDto
> {
  private readonly serviceLogger = new Logger(UserCatalogueService.name);

  constructor(
    private readonly userCatalogueRepository: UserCatalogueRepository,

    prismaService: PrismaService, // Inject PrismaService
  ) {
    super(userCatalogueRepository, prismaService, UserCatalogueResponseDto); // Truyền cả 2 tham số cho super()
  }
}
