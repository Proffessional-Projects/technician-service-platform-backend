import { Injectable } from '@nestjs/common';
import { IPaginationOptions } from 'src/common/interfaces/IPrisma';
import { ExtendedPrismaClient } from 'src/database/database.service';
import { PrismaModelName } from 'src/types/prisma.types';

export type TPaginatedData<T> = {
  data: T[];
  total: number;
  limit: number;
  currentPage: number;
  totalPages: number;
};

@Injectable()
export class PaginationService {
  constructor() {}

  async paginate<T extends PrismaModelName, K>(
    prisma: ExtendedPrismaClient,
    options: IPaginationOptions<T>,
  ): Promise<TPaginatedData<K>> {
    const { model, paginationDto, where, include } = options;
    const { page = 1, limit = 10, sortBy = 'createdAt', sortOrder = 'asc' } = paginationDto;
    const offset = (page - 1) * limit;
    const total = await prisma[model].count({ where });
    const items = await prisma[model].findMany({
      where,
      include,
      orderBy: { [sortBy]: sortOrder },
      skip: offset,
      take: limit,
    });

    return {
      data: items,
      total,
      limit,
      currentPage: page,
      totalPages: Math.ceil(total / limit),
    };
  }
}
