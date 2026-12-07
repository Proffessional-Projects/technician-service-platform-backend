import { MessageType, Prisma } from '@prisma/client';
import { Exclude, Expose } from 'class-transformer';
import { BaseDto } from 'src/common/dtos/base.dto';
import { UserProfileDto } from 'src/users/dto/user.dto';

export class GetMessageResponseDto extends BaseDto implements Prisma.MessageCreateInput {
  isRead?: boolean;
  isDeleted?: boolean;
  sender: Prisma.UserCreateNestedOneWithoutMessagesSentInput;
  attachments?: Prisma.AttachmentCreateNestedManyWithoutMessageInput;
  @Expose() content: string;
  @Expose() messageType: MessageType;
  @Expose() technicianId: string;
  @Exclude() chat;
  @Exclude() receiver;
}

export class ReadMessageCountDto {
  count: number;
}

export class GetChatsResponse extends GetMessageResponseDto {
  @Expose() participant: UserProfileDto;
}
