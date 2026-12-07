import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class SendSupportMessageDto {
  @ApiProperty({
    description: 'Support chat ID',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsString()
  @IsNotEmpty()
  chatId: string;

  @ApiProperty({
    description: 'Message content',
    example: 'Hello, I need help with my booking.',
  })
  @IsOptional()
  @IsString()
  content: string;

  @ApiProperty({
    description: 'File attachments',
    type: 'array',
    items: {
      type: 'string',
      format: 'binary',
    },
    required: false,
  })
  @IsOptional()
  files?: Express.Multer.File[];
}
