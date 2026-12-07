import {
  CallHandler,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/library';
import { NextFunction } from 'express';
import { catchError, Observable } from 'rxjs';
import { APP_ERRORS } from 'src/constants/errors/app';

@Injectable()
export class PrismaErrorInterceptor implements NestInterceptor {
  intercept(
    context: ExecutionContext,
    next: CallHandler<NextFunction>,
  ): Observable<NextFunction | HttpException> | Promise<Observable<HttpException>> {
    return next.handle().pipe(
      catchError((error) => {
        if (error instanceof PrismaClientKnownRequestError) {
          const model = error.meta?.['modelName'] as string;
          Logger.error(error.message, 'PrismaClientError');

          switch (error.code) {
            case 'P2002':
              throw new HttpException(APP_ERRORS.DUPLICATE_ENTRY, HttpStatus.CONFLICT);
            case 'P2025':
              throw new HttpException(
                APP_ERRORS.NOT_FOUND(model || 'Requested resource'),
                HttpStatus.NOT_FOUND,
              );
            case 'P2023':
              throw new HttpException(error.meta.message, HttpStatus.BAD_REQUEST);
            default:
              throw new HttpException(APP_ERRORS.DATABASE_ERROR, HttpStatus.BAD_REQUEST);
          }
        }
        throw error;
      }),
    );
  }
}
