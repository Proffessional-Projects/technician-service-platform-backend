import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { PaginationDto } from 'src/common/dtos/query.dto';
import { NotificationReadStatus } from 'src/common/enums/notification';

export class NotificationPaginationDto extends PaginationDto {
  @IsOptional()
  @IsEnum(NotificationReadStatus)
  @ApiProperty({ enum: NotificationReadStatus })
  type?: NotificationReadStatus;
}
