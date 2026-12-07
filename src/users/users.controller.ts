import {
  Body,
  ClassSerializerInterceptor,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBody,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiInternalServerErrorResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Prisma, Role } from '@prisma/client';
import { instanceToPlain } from 'class-transformer';
import { Roles } from 'src/common/decorators/role.decorator';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { ICustomRequest } from 'src/common/interfaces/custom-request';
import { APP_ERRORS } from 'src/constants/errors/app';
import { ACCOUNT_SUCCESS } from 'src/constants/success/account';
import { JwtAuthGuard } from 'src/JWT/guards/jwt-auth.guard';
import { SerializeHttpResponse } from 'src/utils/serializer';

import { UserQueryDto } from './dto/query.dto';
import { TechnicianDto } from './dto/technician.dto';
import { UpdateProfileDto, UpdateSettingsDto, UpdateUserDto } from './dto/user.dto';
import { TechnicianEntity } from './entity/technician.entity';
import { UserDetail } from './entity/user.entity';
import { UsersService } from './users.service';

@UseInterceptors(ClassSerializerInterceptor)
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('users')
@ApiCookieAuth()
@ApiForbiddenResponse({ description: 'UNAUTHORIZED_REQUEST' })
@ApiUnprocessableEntityResponse({ description: 'BAD_REQUEST' })
@ApiInternalServerErrorResponse({
  description: APP_ERRORS.INTERNAL_SERVER_ERROR,
})
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  create(@Body() createUserDto: Prisma.UserCreateInput) {
    return this.usersService.create(createUserDto);
  }

  @Roles(Role.TECHNICIAN)
  @Post('technician-request')
  @ApiCreatedResponse({
    description: 'Success response from created booking',
    type: TechnicianEntity,
  })
  async createTechnician(@Body() technicianDto: TechnicianDto, @Req() req: ICustomRequest) {
    return this.usersService.createTechnicianProfile(req.user.id, technicianDto);
  }

  @Get()
  findAll(@Query() query: UserQueryDto) {
    return this.usersService.findAll(query);
  }

  @Roles(Role.CUSTOMER, Role.TECHNICIAN)
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @Roles(Role.CUSTOMER, Role.TECHNICIAN)
  @Patch('profile')
  @ApiBody({ type: UpdateProfileDto })
  updateProfile(@Body() updateProfileDto: UpdateProfileDto, @Req() req: ICustomRequest) {
    return this.usersService.updateProfile(req.user.id, updateProfileDto);
  }

  @Roles(Role.CUSTOMER, Role.TECHNICIAN)
  @Patch('setting')
  @ApiBody({ type: UpdateSettingsDto })
  updateSettings(@Body() updateSettingsDto: UpdateSettingsDto, @Req() req: ICustomRequest) {
    return this.usersService.updateSettings(req.user.id, updateSettingsDto);
  }

  @Patch(':id')
  @Roles(Role.CUSTOMER, Role.TECHNICIAN)
  @ApiBody({ type: UpdateUserDto })
  async update(@Param('id') id: string, @Body() updateUserDto: UpdateUserDto) {
    const data = await this.usersService.update({ id }, updateUserDto, { profile: true });
    return SerializeHttpResponse(
      instanceToPlain(new UserDetail(data)),
      HttpStatus.OK,
      ACCOUNT_SUCCESS.USER_UPDATED,
    );
  }

  @Delete('delete-account')
  @Roles(Role.CUSTOMER, Role.TECHNICIAN)
  async deleteAccount(@Req() req: ICustomRequest) {
    return this.usersService.deleteAccount(req.user.id);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.usersService.remove(id);
  }
}
