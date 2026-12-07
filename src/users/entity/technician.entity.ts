import { ApiProperty } from '@nestjs/swagger';
import { AttachmentType, ServiceCategory } from '@prisma/client';

export class Attachment implements AttachmentType {
  name: string;
  @ApiProperty()
  filename: string;

  @ApiProperty()
  url: string;

  @ApiProperty()
  fileExtension: string;
}

export class TechnicianEntity {
  constructor(partial?: Partial<TechnicianEntity>) {
    Object.assign(this, partial);
  }
  // user: Prisma.TechnicianCreateWithoutUserInput;

  @ApiProperty({ enum: ServiceCategory, isArray: true })
  skillSet: ServiceCategory[];

  @ApiProperty({ type: Attachment })
  certificatesDocs: AttachmentType[];

  @ApiProperty({ type: Attachment })
  experienceDocs: AttachmentType[];
}
