import { Controller, Get, HttpStatus, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from 'src/common/decorators/role.decorator';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { JwtAuthGuard } from 'src/JWT/guards/jwt-auth.guard';
import { SerializeHttpResponse } from 'src/utils/serializer';

import { SearchQueryDto } from '../dto/search-query.dto';
import { SearchRegistry } from '../services/search-registry.service';

@ApiTags('Admin Search')
@Controller('admin/search')
@Roles(Role.ADMIN)
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class AdminSearchController {
  constructor(private readonly searchRegistry: SearchRegistry) {}

  @Get('entities')
  @ApiOperation({ summary: 'Get available searchable entities' })
  getAvailableEntities() {
    return {
      entities: this.searchRegistry.getAvailableEntities(),
    };
  }

  @Get(':entity')
  @ApiOperation({ summary: 'Search across different entities' })
  async search(@Param('entity') entity: string, @Query() params: SearchQueryDto) {
    const service = this.searchRegistry.getService(entity);
    const filters = params.filters ? JSON.parse(params.filters) : {};
    const searchParams = {
      ...params,
      filters: filters,
    };

    return SerializeHttpResponse(
      await service.search(searchParams),
      HttpStatus.OK,
      'Search results',
    );
  }
}
