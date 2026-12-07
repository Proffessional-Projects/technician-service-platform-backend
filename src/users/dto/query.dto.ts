import { Role } from '@prisma/client';
import { IsEnum, IsOptional } from 'class-validator';
import { PaginationDto } from 'src/common/dtos/query.dto';

export class UserQueryDto extends PaginationDto {
  @IsOptional()
  @IsEnum(Role)
  role?: Role;
}
