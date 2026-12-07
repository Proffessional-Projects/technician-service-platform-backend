import { PaginationDto } from 'src/common/dtos/query.dto';
import { PrismaIncludeType, PrismaModelName, PrismaWhereType } from 'src/types/prisma.types';

export interface IPaginationOptions<T extends PrismaModelName> {
  model: PrismaModelName;
  paginationDto: PaginationDto;
  where?: PrismaWhereType<T>;
  include?: PrismaIncludeType<T>;
}
