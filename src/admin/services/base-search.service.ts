import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { DatabaseService } from '../../database/database.service';
import {
  IMongoRegexQuery,
  IMongoSearchCondition,
  IMongoWhereClause,
  ISearchableEntity,
  ISearchParams,
  ISearchResult,
  IWhereClause,
  SearchMode,
} from '../interfaces/search.interface';

export interface IFilterMapping {
  path: string; // The actual path in the database (can be nested using dots)
  type?: 'string' | 'number' | 'boolean' | 'date' | 'enum'; // Optional type for value conversion
  mode?: SearchMode; // Optional search mode for string fields
}

@Injectable()
export abstract class BaseSearchService<T> implements ISearchableEntity {
  abstract entity: string;
  abstract searchableColumns: Array<{
    path: string;
    mode?: SearchMode;
  }>;

  // New abstract property for filter mappings
  abstract filterMappings: Record<string, IFilterMapping>;

  constructor(protected readonly db: DatabaseService) {}

  async search(params: ISearchParams): Promise<ISearchResult<T>> {
    const {
      search,
      page = 1,
      limit = 10,
      sortBy,
      sortOrder = 'desc',
      filters,
      mode = 'contains',
      tokenize = false,
    } = params;

    // Build the where clause based on searchable columns and search string
    const whereClause = this.buildWhereClause(search, mode, tokenize, filters);

    // Get total count for pagination
    const total = await this.count(whereClause);

    // Build the query with pagination and sorting
    const items = await this.query(whereClause, {
      skip: (page - 1) * limit,
      take: limit,
      orderBy: sortBy ? { [sortBy]: sortOrder } : undefined,
    });

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  protected abstract query(
    whereClause: IWhereClause,
    options: {
      skip?: number;
      take?: number;
      orderBy?: { [key: string]: Prisma.SortOrder };
    },
  ): Promise<T[]>;

  protected abstract count(whereClause: IWhereClause): Promise<number>;

  protected buildWhereClause(
    search: string,
    defaultMode: SearchMode,
    tokenize: boolean,
    filters?: Record<string, unknown>,
  ): IWhereClause {
    // For each searchable column, create a MongoDB $or condition with $regex for fuzzy matching
    const searchConditions = this.searchableColumns.map(({ path, mode }) => {
      // Split the path into its nested parts
      const pathParts = path.split('.');

      // Create regex pattern for fuzzy matching based on search mode
      const searchMode = mode || defaultMode;
      const fuzzyPattern = this.createSearchPattern(search, searchMode);

      const regexQuery: IMongoRegexQuery = {
        $regex: fuzzyPattern,
        $options: 'i', // case insensitive
      };

      // Build the nested condition recursively
      const buildNestedCondition = (parts: string[]): IMongoSearchCondition => {
        if (parts.length === 1) {
          return {
            [parts[0]]: regexQuery,
          };
        }

        const [current, ...rest] = parts;
        return {
          [current]: buildNestedCondition(rest),
        };
      };

      return buildNestedCondition(pathParts);
    });

    // Process filters with nested paths
    const processedFilters = filters ? this.processFilters(filters) : undefined;

    // Build the base where clause with OR conditions for search and AND conditions for filters
    const baseWhereClause: IMongoWhereClause = {
      OR: searchConditions,
      AND: processedFilters,
    };

    // Convert the MongoDB-style query to Prisma format
    return this.convertToWhereClause(baseWhereClause);
  }

  protected processFilters(filters: Record<string, unknown>): { [key: string]: unknown }[] {
    return Object.entries(filters)
      .filter(([key]) => key in this.filterMappings) // Only process known filters
      .map(([key, value]) => {
        const mapping = this.filterMappings[key];
        const processedValue = this.processFilterValue(value, mapping.type);

        if (!mapping.path.includes('.')) {
          // Handle top-level filters
          return { [mapping.path]: processedValue };
        }

        // Handle nested filters
        const parts = mapping.path.split('.');
        const buildNestedFilter = (parts: string[]): Record<string, unknown> => {
          if (parts.length === 1) {
            return { [parts[0]]: processedValue };
          }

          const [current, ...rest] = parts;
          return {
            [current]: buildNestedFilter(rest),
          };
        };

        return buildNestedFilter(parts);
      });
  }

  protected processFilterValue(value: unknown, type?: string): unknown {
    if (!type) return value;

    switch (type) {
      case 'number':
        return Number(value);
      case 'boolean':
        return Boolean(value);
      case 'date':
        return new Date(value as string);
      case 'enum':
        return value;
      default:
        return value;
    }
  }

  protected createSearchPattern(value: string, mode: SearchMode): string {
    const escapedValue = this.escapeRegexSpecialChars(value);
    switch (mode) {
      case 'startsWith':
        return `^${escapedValue}.*`;
      case 'endsWith':
        return `.*${escapedValue}$`;
      case 'equals':
        return `^${escapedValue}$`;
      case 'contains':
      default:
        // Enhanced fuzzy search pattern that allows for typos
        return value
          .split('')
          .map((char) => `${this.escapeRegexSpecialChars(char)}.*`)
          .join('');
    }
  }

  protected tokenizeSearch(search: string): string[] {
    // Split on spaces but keep quoted phrases together
    const matches = search.match(/[^\s"]+|"([^"]*)"/g) || [];
    return matches.map((token) => token.replace(/^"(.*)"$/, '$1'));
  }

  protected escapeRegexSpecialChars(value: string): string {
    // Escape special regex characters that MongoDB uses
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  private convertToWhereClause(mongoQuery: IMongoWhereClause): IWhereClause {
    // Convert MongoDB $regex to Prisma contains
    const convertRegex = (obj: IMongoRegexQuery): Prisma.StringFilter => {
      if (obj.$regex && obj.$options === 'i') {
        return {
          contains: obj.$regex.replace(/\.\*/g, ''),
          mode: 'insensitive' as Prisma.QueryMode,
        };
      }
      return obj as unknown as Prisma.StringFilter;
    };

    // Recursively process the query object
    const processObject = (obj: IMongoSearchCondition | IMongoWhereClause): IWhereClause => {
      if (typeof obj !== 'object' || obj === null) {
        return obj as IWhereClause;
      }

      if (Array.isArray(obj)) {
        return obj.map((item) =>
          processObject(item as IMongoSearchCondition),
        ) as unknown as IWhereClause;
      }

      const result: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(obj)) {
        if (typeof value === 'object' && value !== null) {
          if ('$regex' in value && '$options' in value) {
            result[key] = convertRegex(value as IMongoRegexQuery);
          } else {
            result[key] = processObject(value as IMongoSearchCondition);
          }
        } else {
          result[key] = value;
        }
      }
      return result as IWhereClause;
    };

    return processObject(mongoQuery);
  }
}
