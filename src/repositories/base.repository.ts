import { Injectable } from '@nestjs/common';
import { PrismaModel, QueryBuilder } from 'src/classes/query-builder.class';
import { ISpecifications } from 'src/common/bases/base.service';

export interface IPaginationResult<TModel> {
  data: TModel[];
  pagination: {
    total: number;
    currentPage: number;
    perpage: number;
    lastPage: number;
    from: number;
    to: number;
    morePages: boolean;
  };
}

export interface IBaseRepository<TModel, ID = number> {
  setTransactionClient(tx: unknown): void;
  findById(id: ID): Promise<TModel | null>;
  findByField(field: string, value: string | number): Promise<TModel | null>;
  update<P extends Partial<TModel>>(id: ID, payload: P): Promise<TModel>;
  create<P extends Partial<TModel>>(payload: P): Promise<TModel>;
  delete(id: ID): Promise<TModel>;
  pagination(
    specification: ISpecifications,
  ): Promise<TModel[] | IPaginationResult<TModel>>;
  query(): QueryBuilder<TModel>;
}

@Injectable()
export class BaseRepository<
  T extends PrismaModel<TModel>,
  TModel,
  ID = number,
> implements IBaseRepository<TModel, ID> {
  private transactionClient: unknown = null;

  constructor(protected readonly model: T) {}

  query(): QueryBuilder<TModel> {
    return new QueryBuilder<TModel>(this.model, this.transactionClient).reset();
  }

  setTransactionClient(tx: unknown): void {
    this.transactionClient = tx;
  }

  async pagination(
    specification: ISpecifications,
  ): Promise<TModel[] | IPaginationResult<TModel>> {
    const { type, keyword, sort, perpage, page, filter } = specification;
    try {
      const result = await this.query()
        .keyword(keyword)
        .filter(filter.simple)
        .sort(sort)
        .execute(type, page, perpage); // ✅ bỏ .reset() ở đây
      this.query().reset();
      return result;
    } catch (error) {
      console.log(error);
      throw error;
    }
  }

  async findById(id: ID): Promise<TModel | null> {
    return this.model.findUnique({ where: { id } });
  }

  async findByField(
    field: string,
    value: string | number,
  ): Promise<TModel | null> {
    const model = await this.model.findUnique({ where: { [field]: value } });
    return model;
  }

  async update<P extends Partial<TModel>>(id: ID, payload: P): Promise<TModel> {
    return this.model.update({ where: { id }, data: payload });
  }

  async create<P extends Partial<TModel>>(payload: P): Promise<TModel> {
    return this.model.create({ data: payload });
  }

  async delete(id: ID): Promise<TModel> {
    const result = await this.model.delete({ where: { id } });
    return result;
  }
}
