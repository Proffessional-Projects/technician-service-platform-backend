import { Prisma } from '@prisma/client';
import { Exclude, Expose } from 'class-transformer';
import { BaseDto } from 'src/common/dtos/base.dto';
import { UpdateProfileDto } from 'src/users/dto/user.dto';

export class CreateChatResponseDto extends BaseDto implements Prisma.ChatCreateInput {
  @Expose() chatId: string;
  @Expose() customerId: string;
  @Expose() technicianId: string;
  @Exclude() technician;
  @Exclude() customer;
  @Expose() bookingId: string;
}

export class GetChatsResponse extends CreateChatResponseDto {
  @Expose() participant: UpdateProfileDto;
  @Expose() booking: { readableId: string };
}
