import {
  BadRequestException,
  Body,
  ClassSerializerInterceptor,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Logger,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Request,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { PaginationDecorator } from 'src/common/decorators/pagination.decorator';
import { Roles } from 'src/common/decorators/role.decorator';
import { PaginationDto } from 'src/common/dtos/query.dto';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { ADMIN_ERRORS } from 'src/constants/errors/admin';
import { ADMIN_SUCCESS } from 'src/constants/success/admin';
import { JwtAuthGuard } from 'src/JWT/guards/jwt-auth.guard';
import { SerializeHttpResponse } from 'src/utils/serializer';

import { AdminService } from './admin.service';
import { ApproveTechnicianDto } from './dto/approveTechnician.dto';
import { GetTechnicianDetailsDto } from './dto/getTechnicianDetails.dto';
import { SoftDeleteUserDto } from './dto/softDelete.dto';
import { SuspendUserDto } from './dto/user-suspension.dto';
import { UsersQueryDto } from './dto/usersQuery.dto';

@UseInterceptors(ClassSerializerInterceptor)
@Roles(Role.ADMIN)
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiCookieAuth()
@Controller('admin')
export class AdminController {
  private logger = new Logger(AdminController.name);
  constructor(private readonly adminService: AdminService) {}

  @Get('stats')
  async getStats() {
    try {
      const stats = await this.adminService.getDashboardStats();
      return SerializeHttpResponse(stats, HttpStatus.OK, ADMIN_SUCCESS.STATS);
    } catch (error) {
      this.logger.error(error);
      return SerializeHttpResponse(null, HttpStatus.INTERNAL_SERVER_ERROR, ADMIN_ERRORS.STATS);
    }
  }

  @Get('active-jobs')
  async getActiveJobs() {
    try {
      const jobs = await this.adminService.getActiveJobs();
      return SerializeHttpResponse(jobs, HttpStatus.OK, ADMIN_SUCCESS.ACTIVE_JOBS);
    } catch (error) {
      this.logger.error(error);
      return SerializeHttpResponse(null, HttpStatus.INTERNAL_SERVER_ERROR, ADMIN_ERRORS.STATS);
    }
  }

  @Get('users')
  @PaginationDecorator([{ name: 'role', enum: Role, required: true }])
  async getUsers(@Query() query: UsersQueryDto) {
    try {
      if (query.role === Role.TECHNICIAN) {
        const { data, pagination } = await this.adminService.getTechnicians(query);
        return SerializeHttpResponse(
          { technicians: data, pagination },
          HttpStatus.OK,
          ADMIN_SUCCESS.USERS,
        );
      } else {
        const { data, pagination } = await this.adminService.getCustomers(query);
        return SerializeHttpResponse(
          { customers: data, pagination },
          HttpStatus.OK,
          ADMIN_SUCCESS.USERS,
        );
      }
    } catch (error) {
      this.logger.error(error);
      return SerializeHttpResponse(null, HttpStatus.INTERNAL_SERVER_ERROR, ADMIN_ERRORS.USERS);
    }
  }

  @Patch('technician/approve')
  async approveTechnician(@Body() { userId }: ApproveTechnicianDto) {
    try {
      const technician = await this.adminService.approveTechnician(userId);
      return SerializeHttpResponse(technician, HttpStatus.OK, ADMIN_SUCCESS.TECHNICIAN_APPROVED);
    } catch (error) {
      this.logger.error(error);
      if (error instanceof NotFoundException) {
        return SerializeHttpResponse(null, HttpStatus.NOT_FOUND, ADMIN_ERRORS.TECHNICIAN_NOT_FOUND);
      }
      return SerializeHttpResponse(
        null,
        HttpStatus.INTERNAL_SERVER_ERROR,
        ADMIN_ERRORS.TECHNICIAN_APPROVAL_FAILED,
      );
    }
  }

  @Get('technician/:userId/verification-details')
  async getTechnicianVerificationDetails(@Param() { userId }: GetTechnicianDetailsDto) {
    try {
      const details = await this.adminService.getTechnicianVerificationDetails(userId);
      return SerializeHttpResponse(details, HttpStatus.OK, ADMIN_SUCCESS.TECHNICIAN_DETAILS);
    } catch (error) {
      this.logger.error(error);
      if (error instanceof NotFoundException) {
        return SerializeHttpResponse(null, HttpStatus.NOT_FOUND, ADMIN_ERRORS.TECHNICIAN_NOT_FOUND);
      }
      return SerializeHttpResponse(
        null,
        HttpStatus.INTERNAL_SERVER_ERROR,
        ADMIN_ERRORS.TECHNICIAN_DETAILS_FAILED,
      );
    }
  }

  @Delete('technician/:userId')
  async softDeleteTechnician(@Param() { userId }: SoftDeleteUserDto) {
    try {
      const technician = await this.adminService.softDeleteTechnician(userId);
      return SerializeHttpResponse(technician, HttpStatus.OK, ADMIN_SUCCESS.TECHNICIAN_DELETED);
    } catch (error) {
      this.logger.error(error);
      if (error instanceof NotFoundException) {
        return SerializeHttpResponse(null, HttpStatus.NOT_FOUND, ADMIN_ERRORS.TECHNICIAN_NOT_FOUND);
      }
      if (error instanceof BadRequestException) {
        return SerializeHttpResponse(null, HttpStatus.BAD_REQUEST, error.message);
      }
      return SerializeHttpResponse(
        null,
        HttpStatus.INTERNAL_SERVER_ERROR,
        ADMIN_ERRORS.TECHNICIAN_DELETE_FAILED,
      );
    }
  }

  @Delete('customer/:userId')
  async softDeleteCustomer(@Param() { userId }: SoftDeleteUserDto) {
    try {
      const customer = await this.adminService.softDeleteCustomer(userId);
      return SerializeHttpResponse(customer, HttpStatus.OK, ADMIN_SUCCESS.CUSTOMER_DELETED);
    } catch (error) {
      this.logger.error(error);
      if (error instanceof NotFoundException) {
        return SerializeHttpResponse(null, HttpStatus.NOT_FOUND, ADMIN_ERRORS.CUSTOMER_NOT_FOUND);
      }
      if (error instanceof BadRequestException) {
        return SerializeHttpResponse(null, HttpStatus.BAD_REQUEST, error.message);
      }
      return SerializeHttpResponse(
        null,
        HttpStatus.INTERNAL_SERVER_ERROR,
        ADMIN_ERRORS.CUSTOMER_DELETE_FAILED,
      );
    }
  }

  @Post('users/:userId/suspend')
  @ApiOperation({ summary: 'Suspend a user' })
  @ApiResponse({ status: 200, description: 'User suspended successfully' })
  async suspendUser(@Param('userId') userId: string, @Body() dto: SuspendUserDto, @Request() req) {
    const result = await this.adminService.suspendUser(userId, req.user.id, dto);
    return SerializeHttpResponse(result, HttpStatus.OK, ADMIN_SUCCESS.USER_SUSPENDED);
  }

  @Post('users/:userId/unsuspend')
  @ApiOperation({ summary: 'Unsuspend a user' })
  @ApiResponse({ status: 200, description: 'User unsuspended successfully' })
  async unsuspendUser(@Param('userId') userId: string) {
    const result = await this.adminService.unsuspendUser(userId);
    return SerializeHttpResponse(result, HttpStatus.OK, ADMIN_SUCCESS.USER_UNSUSPENDED);
  }

  @Get('users/suspended')
  @ApiOperation({ summary: 'Get all suspended users (both technicians and customers)' })
  @ApiResponse({ status: 200, description: 'Returns list of suspended users' })
  @PaginationDecorator([])
  async getSuspendedUsers(@Query() query: PaginationDto) {
    try {
      const { data, pagination } = await this.adminService.getSuspendedUsers(query);
      return SerializeHttpResponse({ users: data, pagination }, HttpStatus.OK, ADMIN_SUCCESS.USERS);
    } catch (error) {
      this.logger.error(error);
      return SerializeHttpResponse(null, HttpStatus.INTERNAL_SERVER_ERROR, ADMIN_ERRORS.USERS);
    }
  }
}
