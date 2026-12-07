import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';

import { SearchMode } from '../interfaces/search.interface';

export class SearchQueryDto {
  @ApiProperty({
    description: 'Search string. Use quotes for exact phrases, e.g., "john doe"',
    example: 'john doe',
    required: true,
  })
  @IsString()
  search: string;

  @ApiProperty({
    description: 'Page number for pagination',
    minimum: 1,
    default: 1,
    required: false,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  page?: number;

  @ApiProperty({
    description: 'Number of items per page',
    minimum: 1,
    default: 10,
    required: false,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  limit?: number;

  @ApiProperty({
    description: 'Field to sort by',
    required: false,
  })
  @IsOptional()
  @IsString()
  sortBy?: string;

  @ApiProperty({
    description: 'Sort order',
    enum: ['asc', 'desc'],
    default: 'desc',
    required: false,
  })
  @IsOptional()
  @IsEnum(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc';

  @ApiProperty({
    description: 'Search mode to use',
    enum: ['contains', 'startsWith', 'endsWith', 'equals'],
    default: 'contains',
    required: false,
  })
  @IsOptional()
  @IsEnum(['contains', 'startsWith', 'endsWith', 'equals'])
  mode?: SearchMode;

  @ApiProperty({
    description: 'Whether to tokenize the search string (split on spaces, respect quotes)',
    default: false,
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  tokenize?: boolean;

  @ApiProperty({
    description: 'Additional filters to apply (JSON stringified object)',
    example: '{"role": "ADMIN", "status": "PENDING"}',
    required: false,
    type: String,
  })
  @IsOptional()
  @IsString()
  filters?: string;
}
