import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ClassConstructor, plainToClass } from 'class-transformer';
import { PrismaService } from 'src/modules/prisma/prisma.service';
import { IBaseRepository } from 'src/repositories/base.repository';

export type TResult<T, R> =
  | T
  | R
  | R[]
  | null
  | string
  | number
  | T[]
  | undefined;

export interface BaseServiceInterface<C, U, T, R, ID = number> {
  save<Q = C | U>(payload: Q, id?: ID): Promise<TResult<T, R>>;
}

@Injectable()
export class BaseService<
  R extends IBaseRepository<TModel, ID>,
  TModel,
  ResponseDto,
  ID = number | string,
> {
  private readonly logger = new Logger(BaseService.name);
  protected modelData: Partial<TModel> | undefined;
  protected model: TModel | undefined;
  protected result: TResult<TModel, ResponseDto> | undefined;

  constructor(
    private readonly repository: R,
    protected readonly prismaService: PrismaService,
    protected readonly dtoClass: ClassConstructor<ResponseDto> | null = null,
  ) {}

  private checkPrismaService(): void {
    if (!this.prismaService) {
      throw new BadRequestException(
        'Không thể mở transactions cho tiến trình này',
      );
    }
  }

  async findById(id: ID): Promise<TModel | null> {
    const model = await this.repository.findById(id);
    if (!model) {
      throw new NotFoundException('Model not found');
    }
    return model;
  }

  async show(id: ID): Promise<TResult<TModel, ResponseDto>> {
    this.result = await this.findById(id);

    return this.getResult();
  }

  async save<P>(payload: P, id?: ID): Promise<TResult<TModel, ResponseDto>> {
    if (!this.prismaService) {
      throw new BadRequestException(
        'Không thể mở transactions cho tiến trình này',
      );
    }

    return await this.prismaService.$transaction(async () => {
      this.checkPrismaService();
      return await this.prepareModelData(payload)
        .then(() => this.beforeSave(id, payload))
        .then(() => this.saveModel(id))
        .then(() => this.afterSave())
        .then(() => this.handleRelation())
        .then(() => this.getResult());
    });
  }

  protected async prepareModelData<P>(payload: P): Promise<this> {
    this.modelData = { ...payload } as Partial<TModel>;
    console.log('Prepare model data:', payload);
    return Promise.resolve(this);
  }

  protected async beforeSave(id?: ID, payload?: unknown): Promise<this> {
    console.log('Before save:', { id, payload });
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

  public async destroy(id: ID): Promise<void> {
    this.checkPrismaService();
    await this.prismaService.$transaction(async () => {
      return await this.beforeDelete(id)
        .then(() => this.deleteModel(id))
        .then(() => this.afterDelete())
        .then(() => this.getResult());
    });
  }

  protected async beforeDelete(id: ID): Promise<this> {
    await this.checkModelExists(id);
    return this;
  }
  private async checkModelExists(id: ID): Promise<this> {
    this.model = (await this.findById(id)) as TModel;

    return this;
  }

  private async deleteModel(id: ID): Promise<this> {
    this.result = await this.repository.delete(id);
    return this;
  }

  private async afterDelete(): Promise<this> {
    return Promise.resolve(this);
  }

  protected async getResult(): Promise<TResult<TModel, ResponseDto>> {
    if (
      this.result === null ||
      this.result === 'string' ||
      this.result === 'number' ||
      this.result === 'boolean'
    ) {
      return Promise.resolve(this.result);
    }
    if (Array.isArray(this.result)) {
      if (this.dtoClass) {
        const transformItem = this.result.map((item) =>
          plainToClass(this.dtoClass as ClassConstructor<ResponseDto>, item, {
            excludeExtraneousValues: true,
          }),
        );
        return Promise.resolve(transformItem);
      }
      return Promise.resolve(this.result as unknown as ResponseDto[]);
    }

    if (this.dtoClass) {
      return Promise.resolve(
        plainToClass(this.dtoClass, this.result, {
          excludeExtraneousValues: true,
        }),
      );
    }

    return Promise.resolve(this.result as unknown as ResponseDto);
  }
}
