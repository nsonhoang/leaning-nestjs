/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-unsafe-call */
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { UserCatalogue } from 'generated/prisma/client';
import { BaseService, TCastField } from 'src/common/bases/base.service';
import { PrismaService } from 'src/modules/prisma/prisma.service';
import { UserCatalogueRepository } from './user.catalogue.repository';
import { UserCatalogueResponseDto } from './dto/user.catologue.response.dto';
import { ValidateService } from 'src/modules/validate/validate.service';
import { StoreRequest } from './dto/store.request';
import { UpdateRequest } from './dto/update.request';
import { UpdatePatchRequest } from './dto/update-patch.request.dto';

@Injectable()
export class UserCatalogueService extends BaseService<
  UserCatalogueRepository,
  UserCatalogue,
  UserCatalogueResponseDto
> {
  private readonly serviceLogger = new Logger(UserCatalogueService.name);

  protected fieldTypes: Record<string, TCastField> = {
    publish: 'number',
    id: 'number', // 👈 nếu id trong Prisma là Int
    // id: 'bigint',  // 👈 nếu id là BigInt
  };

  protected simpleFilter: string[] = ['publish'];
  protected dateFilter: string[] = ['createdAt', 'updatedAt'];

  constructor(
    private readonly userCatalogueRepository: UserCatalogueRepository,
    prismaService: PrismaService,
    private readonly validateService: ValidateService,
  ) {
    super(userCatalogueRepository, prismaService, UserCatalogueResponseDto);
  }

  // BaseService.save(id?, payload?) sẽ truyền id + payload vào đây
  protected async beforeSave(
    id?: number,
    payload?: StoreRequest | UpdateRequest | UpdatePatchRequest,
  ): Promise<this> {
    this.serviceLogger.debug('Before save:', { id, payload });

    if (!payload) {
      throw new BadRequestException('Dữ liệu không hợp lệ');
    }

    // chỉ check unique khi canonical được gửi (create, put, hoặc patch có canonical)
    if (payload.canonical !== undefined) {
      const numericId = typeof id === 'string' ? Number(id) : id;

      try {
        await this.validateService
          .model('userCatalogue')
          .context({ id: numericId })
          .unique('canonical', payload.canonical, 'Canonical đã tồn tại')
          .validate();
      } catch (error) {
        this.serviceLogger.error('Validation failed', error as Error);
        throw new BadRequestException(
          error instanceof Error ? error.message : 'Dữ liệu không hợp lệ',
        );
      }
    }

    return this;
  }
}
