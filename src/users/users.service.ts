import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Prisma, Role } from '@prisma/client';
import { instanceToPlain, plainToClass } from 'class-transformer';
import { SocketEvents } from 'src/common/enums/socket';
import { AUTH_ERRORS } from 'src/constants/errors/auth';
import { ACCOUNT_SUCCESS } from 'src/constants/success/account';
import { AUTH_SUCCESS } from 'src/constants/success/auth';
import { DatabaseService } from 'src/database/database.service';
import { createHashPassword } from 'src/utils';
import { PaginationService } from 'src/utils/pagination';
import { SerializeHttpResponse } from 'src/utils/serializer';

import { UserQueryDto } from './dto/query.dto';
import { TechnicianDto } from './dto/technician.dto';
import { UpdateProfileDto, UpdateSettingsDto } from './dto/user.dto';
import { TechnicianEntity } from './entity/technician.entity';
import { UserEntity } from './entity/user.entity';

@Injectable()
export class UsersService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly paginationService: PaginationService,
    private readonly eventEmitter: EventEmitter2,
  ) {}
  async create(createUserDto: Prisma.UserCreateInput) {
    const user = await this.findOneByCondition(
      {
        email: createUserDto.email.toLowerCase(),
      },
      true,
    );

    if (user?.isDeleted) {
      return SerializeHttpResponse(
        null,
        HttpStatus.BAD_REQUEST,
        AUTH_ERRORS.ACCOUNT_ALREADY_DELETED,
      );
    }

    if (user) {
      return SerializeHttpResponse(null, HttpStatus.BAD_REQUEST, AUTH_ERRORS.DUPLICATE_EMAIL);
    }

    if (createUserDto.phoneNumber) {
      const dbUser = await this.findOneByCondition(
        {
          phoneNumber: createUserDto.phoneNumber.toLowerCase(),
        },
        true,
      );

      if (dbUser) {
        return SerializeHttpResponse(null, HttpStatus.CONFLICT, AUTH_ERRORS.DUPLICATE_PHONE);
      }
    }
    const hashedPassword = await createHashPassword(createUserDto.password);

    const data = {
      ...createUserDto,
      email: createUserDto.email.toLowerCase(),
      password: hashedPassword,
    };
    if (data.role && data?.role !== Role.ADMIN) {
      data[data.role.toLowerCase()] = {
        create: {},
      };
    }
    try {
      const res = await this.databaseService.user.create({
        data,
        include: {
          profile: true,
          technician: true,
          customer: true,
        },
      });
      return SerializeHttpResponse(
        instanceToPlain(new UserEntity(res)),
        HttpStatus.CREATED,
        AUTH_SUCCESS.ACCOUNT_CREATION,
      );
    } catch (error) {
      Logger.error(error);
      return SerializeHttpResponse(
        null,
        HttpStatus.INTERNAL_SERVER_ERROR,
        AUTH_ERRORS.ACCOUNT_CREATION,
      );
    }
  }

  async findAll({ role, ...paginationDto }: UserQueryDto) {
    return this.paginationService.paginate(this.databaseService, {
      model: 'User',
      where: role ? { role } : {},
      include: role ? { customer: true, technician: true } : {},
      paginationDto,
    });
  }

  async findOne(id: string) {
    const data = await this.databaseService.user.findUnique({
      where: { id },
      include: { profile: true, settings: true, technician: true },
    });
    return SerializeHttpResponse(
      plainToClass(UserEntity, data),
      HttpStatus.OK,
      ACCOUNT_SUCCESS.USER,
    );
  }

  async getUserByEmail(email: string) {
    return this.databaseService.user.findUnique({
      where: { email: email.toLowerCase() },
      include: {
        profile: true,
        ConnectedAccount: true,
        technician: true,
        customer: true,
      },
    });
  }

  async findOneByCondition(
    condition: Prisma.UserWhereInput,
    isProfileIncluded = false,
    isTechnicianIncluded = false,
    omitPassword = true,
  ): Promise<Prisma.UserGetPayload<{
    include: { technician: true; profile: true; ConnectedAccount: true; taxInformation: true };
  }> | null> {
    return this.databaseService.user.findFirst({
      where: condition,
      omit: { password: omitPassword },
      include: {
        profile: isProfileIncluded, // Include the related Profile object
        ConnectedAccount: true,
        technician: isTechnicianIncluded,
        taxInformation: true,
      },
    });
  }

  async getCustomer(userId: string) {
    return this.databaseService.user.findFirst({
      where: { id: userId },
      include: { customer: true },
    });
  }

  async findUserWithActiveSession(condition: Prisma.UserWhereInput): Promise<Prisma.UserGetPayload<{
    include: { session: true };
    omit: { password: true };
  }> | null> {
    return this.databaseService.user.findFirst({
      where: { AND: [{ ...condition }, { session: { revoked: false } }] },
      include: {
        session: true,
      },
    });
  }

  async createTechnicianProfile(id: string, updateUserDto: TechnicianDto) {
    const { profileImage, ...requestData } = updateUserDto;
    const data = await this.databaseService.user.update({
      where: { id },
      data: {
        technician: { update: { data: requestData } },
        profile: { update: { profileImage } },
      },
      include: { technician: true, profile: true },
    });

    return SerializeHttpResponse(
      plainToClass(TechnicianEntity, data.technician),
      HttpStatus.OK,
      ACCOUNT_SUCCESS.TECHNICIAN_REQUEST,
    );
  }

  async update(
    condition: Prisma.UserWhereUniqueInput,
    updateUserDto: Prisma.UserUpdateInput,
    include: Prisma.UserInclude,
  ) {
    return this.databaseService.user.update({ where: condition, data: updateUserDto, include });
  }

  async updateProfile(userId: string, updateProfileDto: UpdateProfileDto) {
    if (updateProfileDto.phoneNumber) {
      const existingUser = await this.databaseService.user.findFirst({
        where: {
          phoneNumber: updateProfileDto.phoneNumber,
          id: { not: userId },
        },
      });

      if (existingUser) {
        return SerializeHttpResponse(null, HttpStatus.CONFLICT, AUTH_ERRORS.DUPLICATE_PHONE);
      }
    }

    const profileCreatePayload: Prisma.ProfileCreateWithoutUserInput = {
      fullName: String(updateProfileDto?.fullName || ''),
      profileImage: String(updateProfileDto.profileImage || ''),
    };

    const data = await this.databaseService.user.update({
      include: { profile: true, technician: true, settings: true },
      where: { id: userId },
      data: {
        phoneNumber: updateProfileDto.phoneNumber,
        profile: {
          upsert: {
            update: profileCreatePayload,
            create: profileCreatePayload,
            where: { userId },
          },
        },
        ...(updateProfileDto.technician
          ? {
              technician: {
                update: {
                  ...updateProfileDto.technician,
                },
              },
            }
          : {}),
      },
    });

    // Emit profile updated event
    this.eventEmitter.emit(SocketEvents.PROFILE_UPDATED, {
      id: data.id,
      fullName: data.profile?.fullName,
      profileImage: data.profile?.profileImage,
    });

    return SerializeHttpResponse(
      plainToClass(UserEntity, data),
      HttpStatus.OK,
      ACCOUNT_SUCCESS.PROFILE_UPDATED,
    );
  }

  async updateSettings(userId: string, updateSettingsDto: UpdateSettingsDto) {
    const data = await this.databaseService.user.update({
      include: { settings: true },
      where: { id: userId },
      data: {
        settings: {
          upsert: {
            update: updateSettingsDto,
            create: updateSettingsDto,
            where: { userId },
          },
        },
      },
    });
    return SerializeHttpResponse(
      plainToClass(UserEntity, data),
      HttpStatus.OK,
      ACCOUNT_SUCCESS.SETTINGS_UPDATED,
    );
  }

  async remove(id: string) {
    return this.databaseService.user.delete({ where: { id } });
  }

  async deleteAccount(userId: string) {
    // Check if user exists
    const user = await this.databaseService.user.findUnique({
      where: { id: userId },
      include: { customer: true, technician: true },
    });

    if (!user) {
      return SerializeHttpResponse(null, HttpStatus.NOT_FOUND, AUTH_ERRORS.USER_NOT_FOUND);
    }

    // Check for active bookings/jobs
    if (user.customer) {
      const activeBookings = await this.databaseService.booking.findMany({
        where: {
          customerId: user.customer.id,
          status: {
            in: ['BOOKING_CONFIRMED', 'TECH_EN_ROUTE', 'IN_PROGRESS', 'PENDING_PAYMENT'],
          },
        },
      });

      if (activeBookings.length > 0) {
        return SerializeHttpResponse(
          null,
          HttpStatus.BAD_REQUEST,
          AUTH_ERRORS.ACCOUNT_DELETE_ACTIVE_BOOKINGS,
        );
      }
    }

    if (user.technician) {
      const activeJobs = await this.databaseService.booking.findMany({
        where: {
          technicianId: user.technician.id,
          status: {
            in: ['BOOKING_CONFIRMED', 'TECH_EN_ROUTE', 'IN_PROGRESS', 'PENDING_PAYMENT'],
          },
        },
      });

      if (activeJobs.length > 0) {
        return SerializeHttpResponse(
          null,
          HttpStatus.BAD_REQUEST,
          AUTH_ERRORS.ACCOUNT_DELETE_ACTIVE_JOBS,
        );
      }
    }

    // Revoke active sessions
    await this.databaseService.session.updateMany({
      where: { userId },
      data: { revoked: true },
    });

    // Mark user as deleted by updating the email to prevent future signups
    const updatedUser = await this.databaseService.user.update({
      where: { id: userId },
      data: {
        isDeleted: true,
      },
      include: { profile: true },
    });

    return SerializeHttpResponse(
      {
        id: updatedUser.id,
        email: user.email,
      },
      HttpStatus.OK,
      ACCOUNT_SUCCESS.ACCOUNT_DELETED,
    );
  }
}
