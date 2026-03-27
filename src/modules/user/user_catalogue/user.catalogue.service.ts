/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-unsafe-call */
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { UserCatalogue } from 'generated/prisma/client';
import { BaseService } from 'src/common/bases/base.service';
import { PrismaService } from 'src/modules/prisma/prisma.service';
import { UserCatalogueRepository } from './user.catalogue.repository';
import { UserCatalogueResponseDto } from './dto/user.catologue.response.dto';
import { ValidateService } from 'src/modules/validate/validate.service';
import { StoreRequest } from './dto/store.request';
import { UpdateRequest } from './dto/update.request';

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
    private readonly validateService: ValidateService,
  ) {
    super(userCatalogueRepository, prismaService, UserCatalogueResponseDto); // Truyền cả 2 tham số cho super()
  }

  protected async beforeSave(
    id?: number,
    payload?: StoreRequest | UpdateRequest,
  ): Promise<this> {
    console.log('Before save:', { id, payload });
    if (!payload) {
      throw new BadRequestException('Dữ liệu không hợp lệ');
    }

    try {
      await this.validateService
        .model('userCatalogue')
        .context({ id })
        .unique('canonical', payload.canonical, 'Canonical đã tồn tại')
        .validate();
    } catch (error) {
      this.serviceLogger.error('Validation failed', error);
      throw new BadRequestException('Dữ liệu không hợp lệ');
    }
    return this;
  }
}
