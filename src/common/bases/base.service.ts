import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ClassConstructor, plainToClass } from 'class-transformer';
import { Request } from 'express';
import { PrismaService } from 'src/modules/prisma/prisma.service';
import {
  IBaseRepository,
  IPaginationResult,
} from 'src/repositories/base.repository';
import * as qs from 'qs';

export type TResult<T, R> =
  | T
  | R
  | R[]
  | null
  | string
  | number
  | T[]
  | undefined
  | IPaginationResult<T>;

export interface BaseServiceInterface<C, U, T, R, ID = number> {
  save<Q = C | U>(payload: Q, id?: ID): Promise<TResult<T, R>>;
  show(id: ID): Promise<TResult<T, R>>;
  paginate(request: Request): Promise<TResult<T, R>>;
  destroy(id: ID): Promise<TResult<T, R>>;
}

export type TKeyword = {
  q: string;
  fields: string[];
};
export interface ISpecifications {
  type: boolean;
  perpage: number;
  page: number;
  sort: string;
  keyword: TKeyword;
  filter: {
    simple: Record<
      string,
      string | number | boolean | bigint | Record<string, string | number>
    >;

    date: Record<
      string,
      string | number | boolean | bigint | Record<string, string | number>
    >;
  };
}
export type TCastField = 'string' | 'number' | 'boolean' | 'bigint';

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

  protected sort: string = 'id,desc';
  protected perpage: number = 20;
  protected searchFields: string[] = ['name'];
  protected simpleFilter: string[] = ['publish', 'id'];

  protected dateFilter: string[] = ['createdAt', 'updatedAt'];
  protected fieldTypes: Record<string, TCastField> = {};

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

  private buildFilter(
    query: Record<string, string>,
    filters: string[],
  ): Record<
    string,
    string | number | boolean | bigint | Record<string, string | number>
  > {
    const conditions: Record<
      string,
      string | number | boolean | bigint | Record<string, string | number>
    > = {};

    for (const field of filters) {
      // case id = 2 (simple)
      if (query[field] && query[field] !== undefined) {
        const value = query[field];
        const fieldType = this.fieldTypes[field];

        if (fieldType) {
          switch (fieldType) {
            case 'number': {
              conditions[field] = parseInt(value, 10);
              break;
            }
            case 'bigint': {
              try {
                conditions[field] = BigInt(value);
              } catch {
                conditions[field] = value;
              }
              break;
            }
            case 'boolean': {
              conditions[field] = value === 'true' || value === '1';
              break;
            }
            default:
              conditions[field] = value;
              break;
          }
        } else {
          conditions[field] = value;
        }
      }

      // case id_gte, id_lt (range)
      if (field === 'id') {
        const from = query['id_gte'];
        const to = query['id_lt'];

        if (from || to) {
          const range: { gte?: number; lt?: number } = {};
          if (from) range.gte = parseInt(from, 10);
          if (to) range.lt = parseInt(to, 10);

          conditions['id'] = range;
        }
      }
    }

    return conditions;
  }

  private specifications(request: Request): ISpecifications {
    const queryString = request.url.split('?')[1] ?? '';

    const query = qs.parse(queryString, { depth: 5 }) as Record<string, string>;
    console.log('Parsed query:', query);

    return {
      type: query.type === 'all',
      perpage: query.perpage ? parseInt(query.perpage, 10) : this.perpage,
      page: query.page ? parseInt(query.page) : 1,
      sort: query.sort ?? this.sort,
      keyword: {
        q: query.keyword ?? null,
        fields: this.searchFields,
      },
      filter: {
        simple: this.buildFilter(query, this.simpleFilter),

        date: this.buildFilter(query, this.dateFilter),
      },
    };
  }

  async paginate(request: Request): Promise<TResult<TModel, ResponseDto>> {
    const specifications = this.specifications(request);
    console.log('Specifications for pagination:', specifications);
    this.result = await this.repository.pagination(specifications);
    return this.getResult();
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

  public async destroy(id: ID): Promise<TResult<TModel, ResponseDto>> {
    this.checkPrismaService();
    return await this.prismaService.$transaction(async () => {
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

    if (
      typeof this.result === 'object' &&
      'data' in this.result &&
      'pagination' in this.result
    ) {
      const paginationResult = this
        .result as unknown as IPaginationResult<TModel>;
      if (this.dtoClass) {
        const transformItem = this.result.data.map((item) =>
          plainToClass(this.dtoClass as ClassConstructor<ResponseDto>, item, {
            excludeExtraneousValues: true,
          }),
        );
        return Promise.resolve({
          ...paginationResult,
          data: transformItem,
        } as unknown as TResult<TModel, ResponseDto>);
      }
      return Promise.resolve(this.result as unknown as ResponseDto);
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
