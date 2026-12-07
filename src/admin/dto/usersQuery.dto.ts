import { Role } from '@prisma/client';
import { IsEnum } from 'class-validator';
import { PaginationDto } from 'src/common/dtos/query.dto';

export class UsersQueryDto extends PaginationDto {
  @IsEnum(Role)
  role: Role;
}
