import { Injectable, Logger } from '@nestjs/common';
import { IBaseRepository } from 'src/repositories/base.repository';

@Injectable()
export class BaseService<
  R extends IBaseRepository<TModel, ID>,
  TModel,
  ID = number,
> {
  private readonly logger = new Logger(BaseService.name);
  constructor(private readonly repository: R) {}

  async show(id: number | string): Promise<TModel | null> {
    const model = await this.repository.findById(id as ID);

    return model;
  }
}
