import { Injectable } from '@nestjs/common';

type PrismaModel<TModel> = {
  findUnique: (args: any) => Promise<TModel | null>;
  findMany: (args: any) => Promise<TModel[]>;
  create: (args: any) => Promise<TModel>;
  update: (args: any) => Promise<TModel>;
  delete: (args: any) => Promise<TModel>;
};

export interface IBaseRepository<TModel, ID = number> {
  setTransactionClient(tx: unknown): void;
  findById(id: ID): Promise<TModel | null>;
  findByField(field: string, value: string | number): Promise<TModel | null>;
  update<P extends Partial<TModel>>(id: ID, payload: P): Promise<TModel>;
  create<P extends Partial<TModel>>(payload: P): Promise<TModel>;
  delete(id: ID): Promise<TModel>;
}

@Injectable()
export class BaseRepository<
  T extends PrismaModel<TModel>,
  TModel,
  ID = number,
> implements IBaseRepository<TModel, ID> {
  private transactionClient: unknown = null;

  constructor(protected readonly model: T) {}

  setTransactionClient(tx: unknown): void {
    this.transactionClient = tx;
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
    return await this.model.update({ where: { id }, data: payload });
  }

  async create<P extends Partial<TModel>>(payload: P): Promise<TModel> {
    return await this.model.create({ data: payload });
  }
  async delete(id: ID): Promise<TModel> {
    const result = await this.model.delete({ where: { id } });
    return result;
  }
}
