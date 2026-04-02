import { TKeyword } from 'src/common/bases/base.service';

export interface IQueryBuilder {
  where?: Record<string, unknown>;
  include?: Record<string, boolean>;
  orderBy?: Record<string, 'asc' | 'desc'> | Record<string, 'asc' | 'desc'>[];
  skip?: number;
  take?: number;
}

export const HasQuery = {
  keyword: (query: IQueryBuilder, keyword?: TKeyword): IQueryBuilder => {
    if (!keyword || !keyword.fields.length) return query;

    const orWhere = keyword.fields.map((field) => ({
      [field]: {
        contains: keyword.q,
        mode: 'intensive',
      },
    }));

    if (!query.where) query.where = {};

    if (Object.keys(query.where).length > 0) {
      query.where = { AND: [query.where, { OR: orWhere }] };
    } else {
      query.where = {
        OR: orWhere,
      };
    }
    return query;
  },

  simpleFilter(
    query: IQueryBuilder,
    filter?: Record<string, string | Record<string, string>>,
  ): IQueryBuilder {
    if (!filter || !Object.keys(filter).length) return query;

    if (!query.where) query.where = {};

    Object.entries(filter).forEach(([field, value]) => {
      if (value !== null && value !== undefined && value !== '') {
        query.where![field] = value;
      }
    });

    return query;
  },
};

// export const QueryBuilder = {

// }
