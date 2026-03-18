import { Injectable } from '@nestjs/common';

type PrismaModel<TModel> = {
  findUnique: (args: any) => Promise<TModel | null>;
  findMany: (args: any) => Promise<TModel[]>;
  create: (args: any) => Promise<TModel>;
  update: (args: any) => Promise<TModel>;
  delete: (args: any) => Promise<TModel>;
};

export interface IBaseRepository<TModel, ID = number> {
  findById(id: ID): Promise<TModel | null>;
}

@Injectable()
export class BaseRepository<
  T extends PrismaModel<TModel>,
  TModel,
  ID = number,
> implements IBaseRepository<TModel, ID> {
  constructor(protected readonly model: T) {}

  async findById(id: ID): Promise<TModel | null> {
    return this.model.findUnique({ where: { id } });
  }
}
