import { ApiProperty } from '@nestjs/swagger';
import { SupportStatus } from '@prisma/client';
import { IsEnum, IsNotEmpty } from 'class-validator';

export class UpdateSupportChatStatusDto {
  @ApiProperty({
    description: 'New status for the chat',
    enum: SupportStatus,
    example: SupportStatus.RESOLVED,
  })
  @IsNotEmpty()
  @IsEnum(SupportStatus)
  status: SupportStatus;
}
