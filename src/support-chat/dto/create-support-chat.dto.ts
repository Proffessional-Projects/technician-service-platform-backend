import { ApiProperty } from '@nestjs/swagger';
import { SupportStatus } from '@prisma/client';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateSupportChatDto {
  @ApiProperty({ description: 'Subject of the support chat' })
  @IsString()
  @IsNotEmpty()
  subject: string;

  @ApiProperty({ description: 'Initial message' })
  @IsString()
  @IsNotEmpty()
  initialMessage: string;

  @ApiProperty({ description: 'Booking ID (optional)', required: false })
  @IsString()
  @IsOptional()
  bookingId?: string;
}

export class UpdateSupportChatStatusDto {
  @ApiProperty({
    description: 'New status for the chat',
    enum: SupportStatus,
    example: SupportStatus.RESOLVED,
  })
  @IsEnum(SupportStatus)
  @IsNotEmpty()
  status: SupportStatus;
}
