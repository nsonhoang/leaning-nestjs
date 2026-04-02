import { TKeyword } from 'src/common/bases/base.service';
import { IPaginationResult } from 'src/repositories/base.repository';

export type PrismaModel<TModel> = {
  findUnique: (args: any) => Promise<TModel | null>;
  findMany: (args: any) => Promise<TModel[]>;
  create: (args: any) => Promise<TModel>;
  update: (args: any) => Promise<TModel>;
  delete: (args: any) => Promise<TModel>;
  count: (args: any) => Promise<number>;
};

export interface IQueryBuilder {
  where?: Record<string, unknown> | { AND?: any[]; OR?: any[] };
  include?: Record<string, boolean>;
  orderBy?: Record<string, 'asc' | 'desc'> | Record<string, 'asc' | 'desc'>[];
  skip?: number;
  take?: number;
}

export class QueryBuilder<T> {
  private query!: IQueryBuilder;

  constructor(
    private readonly model: PrismaModel<T>,
    private transactionClient?: unknown,
  ) {
    this.query = {};
  }

  keyword(keyword?: TKeyword): this {
    if (!keyword || !keyword.fields.length || !keyword.q) return this;

    const orWhere = keyword.fields.map((field) => ({
      [field]: {
        contains: keyword.q,
      },
    }));

    // đảm bảo where là object thông thường, không phải primitive
    if (!this.query.where || typeof this.query.where !== 'object') {
      this.query.where = {};
    }

    // nếu where hiện tại đã là { AND: [...], OR: [...] } thì merge tiếp AND
    const currentWhere = this.query.where as Record<string, unknown>;

    if (Object.keys(currentWhere).length > 0) {
      // nếu đã có AND thì push thêm; nếu chưa có thì tạo mới
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
      const andArray = Array.isArray((currentWhere as any).AND)
        ? // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
          (currentWhere as any).AND
        : [currentWhere];

      this.query.where = {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        AND: [...andArray, { OR: orWhere }],
      };
    } else {
      this.query.where = {
        OR: orWhere,
      };
    }

    return this;
  }

  filter(
    filter?: Record<
      string,
      string | number | boolean | bigint | Record<string, string | number>
    >,
  ): this {
    if (!filter || !Object.keys(filter).length) return this;

    if (!this.query.where) this.query.where = {};

    Object.entries(filter).forEach(([field, value]) => {
      if (value !== null && value !== undefined && value !== '') {
        this.query.where![field] = value;
      }
    });
    console.log('filter');
    return this;
  }

  sort(sort?: string): this {
    if (!sort) return this;

    const sorts = sort.split(',').map((s) => s.trim());
    const orderBy: Record<string, 'asc' | 'desc'>[] = [];
    for (let i = 0; i < sorts.length; i += 2) {
      const field = sorts[i];
      const direction = (sorts[i + 1] || 'asc').toLowerCase() as 'asc' | 'desc';
      if (field) {
        orderBy.push({
          [field]: direction,
        });
      }
    }
    this.query.orderBy = orderBy;
    console.log('sort');
    return this;
  }
  with(relations: Record<string, boolean>): this {
    this.query.include = { ...this.query.include, ...relations };
    return this;
  }
  limit(limit: number): this {
    this.query.take = limit;
    return this;
  }

  offset(offset: number): this {
    this.query.skip = offset;
    return this;
  }

  async get(): Promise<T[]> {
    return this.model.findMany(this.query);
  }

  async count(): Promise<number> {
    const args = this.query.where ? { where: this.query.where } : {};
    return await this.model.count(args);
  }

  setPagination(page: number = 1, perpage: number = 20): this {
    const skip = (page - 1) * perpage;
    if (skip > 0) {
      this.query.skip = skip;
    }
    this.query.take = perpage;
    return this;
  }

  async paginate(
    page: number = 1,
    perpage: number = 20,
  ): Promise<IPaginationResult<T>> {
    const total = await this.count();
    this.setPagination(page, perpage);
    const data = await this.model.findMany(this.query);
    const lastPage = Math.ceil(total / perpage);
    const from = (page - 1) * perpage + 1;
    const to = Math.min(from + data.length - 1, total);
    return {
      data,
      pagination: {
        total,
        currentPage: page,
        perpage,
        lastPage,
        from: from > 0 ? 0 : from,
        to: to < 0 ? 0 : to,
        morePages: page < lastPage,
      },
    };
  }
  async execute(
    type?: boolean,
    page: number = 1,
    perpage: number = 20,
  ): Promise<T[] | IPaginationResult<T>> {
    if (type) {
      return await this.get();
    }
    return await this.paginate(page, perpage);
  }
  getQuery(): IQueryBuilder {
    return this.query;
  }

  reset(): this {
    this.query = {};
    return this;
  }
}
