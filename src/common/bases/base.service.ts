import { BadRequestException, Injectable, Logger } from '@nestjs/common';

import { PrismaService } from 'src/modules/prisma/prisma.service';

import { IBaseRepository } from 'src/repositories/base.repository';

type TResult<T> = T | null | string | number | T[] | undefined;
@Injectable()
export class BaseService<
  R extends IBaseRepository<TModel, ID>,
  TModel,
  ID = number,
> {
  private readonly logger = new Logger(BaseService.name);
  protected modelData: Partial<TModel> | undefined;
  protected model: TModel | undefined;
  protected result: TResult<TModel>;

  constructor(
    private readonly repository: R,
    protected readonly prismaService: PrismaService,
  ) {}

  async show(id: number | string): Promise<TModel | null> {
    const model = await this.repository.findById(id as ID);

    return model;
  }

  async save<P>(payload: P, id?: ID): Promise<TResult<TModel>> {
    if (!this.prismaService) {
      throw new BadRequestException(
        'Không thể mở transactions cho tiến trình này',
      );
    }

    return await this.prismaService.$transaction(async () => {
      return await this.prepareModelData(payload)
        .then(() => this.beforeSave())
        .then(() => this.saveModel(id))
        .then(() => this.afterSave())
        .then(() => this.handleRelation())
        .then(() => this.getResult());
    });
  }

  protected async prepareModelData<P>(payload: P): Promise<this> {
    this.modelData = { ...payload } as Partial<TModel>;
    return Promise.resolve(this);
  }

  protected async beforeSave(): Promise<this> {
    // Perform any necessary operations before saving the model
    return Promise.resolve(this);
  }

  protected async handleRelation(): Promise<this> {
    // Perform any necessary operations to handle relations
    return Promise.resolve(this);
  }

  protected async afterSave(): Promise<this> {
    // Perform any necessary operations after saving the model
    return Promise.resolve(this);
  }

  protected async saveModel(id?: ID): Promise<this> {
    if (!this.modelData) {
      throw new Error(
        'Model data is not prepared. Call prepareModelData first.',
      );
    }
    if (id) {
      this.model = await this.repository.update(id, this.modelData);
    } else {
      this.model = await this.repository.create(this.modelData);
    }
    this.result = this.model;
    return this;
  }

  protected async getResult(): Promise<TResult<TModel>> {
    return Promise.resolve(this.result);
  }
}
