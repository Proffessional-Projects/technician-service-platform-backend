import { $Enums, Prisma } from '@prisma/client';
import { Exclude } from 'class-transformer';
import { BaseDto } from 'src/common/dtos/base.dto';

export class SendMessageDto extends BaseDto implements Prisma.MessageCreateInput {
  chatId: string;
  content: string;
  messageType: $Enums.MessageType;
  to: string;
  from: string;
  isRead?: boolean;
  isDeleted?: boolean;
  sender: Prisma.UserCreateNestedOneWithoutMessagesSentInput;
  attachments?: { create: Prisma.AttachmentCreateWithoutMessageInput[] }; // Ensure correct format
  @Exclude() chat;
  @Exclude() receiver;
}
