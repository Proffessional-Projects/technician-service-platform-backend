import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AttachmentType } from '@prisma/client';
import * as AWS from 'aws-sdk';
import { Config } from 'src/constants/config';
import { UPLOAD_ERRORS } from 'src/constants/errors/uploadErrors';
import { UPLOAD_SUCCESS } from 'src/constants/success/upload';
import { ISerialized, SerializeHttpResponse } from 'src/utils/serializer';

@Injectable()
export class UploadService {
  private s3: AWS.S3;
  private S3_BUCKET: string;

  constructor(private readonly configService: ConfigService) {
    AWS.config.update({
      region: this.configService.get<string>(Config.AWS_REGION), // e.g., 'us-east-1'
      accessKeyId: this.configService.get<string>(Config.AWS_ACCESS_KEY),
      secretAccessKey: this.configService.get<string>(Config.AWS_SECRET_KEY),
    });

    this.S3_BUCKET = this.configService.get<string>(Config.AWS_BUCKET_NAME);
    this.s3 = new AWS.S3({
      apiVersion: this.configService.get<string>(Config.AWS_VERSION),
    });
  }

  async upload(files: Array<Express.Multer.File>) {
    const attachments: AttachmentType[] = [];

    const uploads = files.map((file) => this.uploadToAWS(file));
    const uploaded = await Promise.all(uploads);

    for (const data of uploaded) {
      attachments.push(data as AttachmentType);
    }

    return SerializeHttpResponse(attachments, HttpStatus.CREATED, UPLOAD_SUCCESS.UPLOADED);
  }

  async uploadToAWS(file: Express.Multer.File): Promise<AttachmentType | ISerialized<null>> {
    const sanitizedFileName = this.sanitizeFileName(file.originalname);
    const key = `${this.configService.get<string>(Config.NODE_ENV)}/${Date.now()}_${sanitizedFileName}`;

    const params = {
      Bucket: this.S3_BUCKET,
      Key: key,
      Body: file.buffer,
      // ACL: 'public-read',
      ContentType: file.mimetype,
    };

    try {
      const data = await this.s3.upload(params).promise();
      return { url: data.Location, name: sanitizedFileName };
    } catch (error) {
      Logger.error(error, 'AwsUploadService:upload');
      return SerializeHttpResponse(null, HttpStatus.BAD_REQUEST, UPLOAD_ERRORS.UPLOAD_FAILED);
    }
  }

  private sanitizeFileName(fileName: string): string {
    // Remove file extension
    const extension = fileName.split('.').pop();
    const nameWithoutExt = fileName.slice(0, -(extension.length + 1));

    // Replace all non-alphanumeric characters (except underscore) with empty string
    const sanitizedName = nameWithoutExt.replace(/[^a-zA-Z0-9_]/g, '');

    // Add extension back
    return `${sanitizedName}.${extension}`;
  }

  // findAll() {
  //   return `This action returns all upload`;
  // }

  // findOne(id: number) {
  //   return `This action returns a #${id} upload`;
  // }

  // update(id: number, updateUploadDto: UpdateUploadDto) {
  //   return `This action updates a #${id} upload`;
  // }

  // remove(id: number) {
  //   return `This action removes a #${id} upload`;
  // }
}
