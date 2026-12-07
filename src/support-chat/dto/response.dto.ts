import { ApiProperty } from '@nestjs/swagger';
import { Role, SupportStatus } from '@prisma/client';
import { Exclude, Type } from 'class-transformer';

export class SupportMessageResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  content: string;

  @ApiProperty()
  isRead: boolean;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  senderId: string;

  @ApiProperty({ type: [Object] })
  attachments: Array<{
    name: string;
    url: string;
  }>;

  @ApiProperty()
  @Type(() => SenderResponseDto)
  sender: SenderResponseDto;
}

export class SenderResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  fullName: string;

  @ApiProperty()
  role: Role;
}

export class SupportChatResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  adminId: string;

  @ApiProperty()
  userId: string;

  @ApiProperty()
  userType: Role;

  @ApiProperty()
  status: SupportStatus;

  @ApiProperty()
  subject: string;

  @ApiProperty({ required: false })
  bookingId?: string;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiProperty({ type: [SupportMessageResponseDto] })
  @Type(() => SupportMessageResponseDto)
  messages: SupportMessageResponseDto[];

  @ApiProperty()
  unreadCount: number;

  @ApiProperty()
  @Type(() => ParticipantResponseDto)
  participant: ParticipantResponseDto;

  @Exclude()
  isDeleted: boolean;
}

export class ParticipantResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  fullName: string;

  @ApiProperty({ required: false })
  profileImage?: string;

  @ApiProperty()
  role: Role;
}
