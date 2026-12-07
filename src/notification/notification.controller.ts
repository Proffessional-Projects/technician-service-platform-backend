import { Body, Controller, Get, Patch, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiInternalServerErrorResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from 'src/common/decorators/role.decorator';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { ICustomRequest } from 'src/common/interfaces/custom-request';
import { APP_ERRORS } from 'src/constants/errors/app';
import { JwtAuthGuard } from 'src/JWT/guards/jwt-auth.guard';

import { MarkReadDto } from './dto/mark-read.dto';
import { NotificationPaginationDto } from './dto/notification-pagination.dto';
import { NotificationService } from './notification.service';

@Roles(Role.ADMIN)
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiCookieAuth()
@ApiForbiddenResponse({ description: 'UNAUTHORIZED_REQUEST' })
@ApiUnprocessableEntityResponse({ description: 'BAD_REQUEST' })
@ApiInternalServerErrorResponse({
  description: APP_ERRORS.INTERNAL_SERVER_ERROR,
})
@Controller('notification')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Roles(Role.CUSTOMER, Role.TECHNICIAN)
  @Get('all')
  async findAll(@Req() req: ICustomRequest, @Query() query: NotificationPaginationDto) {
    return await this.notificationService.findAll(req.user.id, query);
  }

  @Roles(Role.CUSTOMER, Role.TECHNICIAN)
  @Get('unread-count')
  async getUnreadCount(@Req() req: ICustomRequest) {
    return await this.notificationService.getUnreadCount(req.user.id);
  }

  @Roles(Role.CUSTOMER, Role.TECHNICIAN)
  @Patch('mark-read')
  async markRead(@Req() req: ICustomRequest, @Body() markReadDto: MarkReadDto) {
    return await this.notificationService.markRead(req.user.id, markReadDto);
  }
}
