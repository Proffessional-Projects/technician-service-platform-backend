import { applyDecorators } from '@nestjs/common';
import { ApiQuery, ApiQueryOptions } from '@nestjs/swagger';
import { Prisma, Role } from '@prisma/client';
import { Roles } from 'src/common/decorators/role.decorator';

export function PaginationDecorator(additionalDecorators: ApiQueryOptions[] = []) {
  return applyDecorators(
    Roles(Role.TECHNICIAN),

    ApiQuery({ name: 'page', type: Number, required: false, description: 'Page number' }),

    ApiQuery({ name: 'limit', type: Number, required: false, description: 'Limit for pagination' }),

    ApiQuery({ name: 'sortBy', type: String, required: false, description: 'Field to sort by' }),

    ApiQuery({
      name: 'sortOrder',
      enum: Prisma.SortOrder,
      required: false,
      description: 'Sortby asc/desc',
    }),

    ...additionalDecorators.map((d) => ApiQuery({ ...d })),
  );
}
