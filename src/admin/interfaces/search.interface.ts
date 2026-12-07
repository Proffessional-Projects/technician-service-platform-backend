import { Prisma } from '@prisma/client';

export type SearchMode = 'contains' | 'startsWith' | 'endsWith' | 'equals';

export interface ISearchParams {
  search: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  filters?: Record<string, unknown>;
  mode?: SearchMode;
  tokenize?: boolean;
}

export interface ISearchResult<T> {
  items: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  highlights?: Record<string, string[]>;
}

export interface ISearchableEntity {
  entity: string;
  searchableColumns: Array<{
    path: string;
    mode?: SearchMode;
  }>;
}

// MongoDB style query interfaces
export interface IMongoRegexQuery {
  $regex: string;
  $options: string;
}

export interface IMongoFieldQuery {
  [key: string]: IMongoRegexQuery | unknown;
}

export interface IMongoNestedQuery {
  [key: string]: IMongoFieldQuery;
}

export type IMongoSearchCondition = IMongoFieldQuery | IMongoNestedQuery;

export interface IMongoWhereClause {
  OR?: IMongoSearchCondition[];
  AND?: Record<string, unknown>[];
}

// Prisma style query types
export interface IWhereClause {
  OR?: Array<{
    [key: string]: Prisma.StringFilter | Record<string, Prisma.StringFilter> | unknown;
  }>;
  AND?: Record<string, unknown>[];
}

type SearchOperators = {
  contains?: string;
  startsWith?: string;
  endsWith?: string;
  equals?: string;
  mode?: Prisma.QueryMode;
};

type NestedSearchCondition = {
  [key: string]: {
    [key: string]: SearchOperators;
  };
};

type DirectSearchCondition = {
  [key: string]: SearchOperators;
};

export type SearchCondition = NestedSearchCondition | DirectSearchCondition;

export type WhereClause = {
  OR: SearchCondition[];
  AND?: { [key: string]: unknown }[];
};
