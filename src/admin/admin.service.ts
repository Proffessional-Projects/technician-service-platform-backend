import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, NotificationAction, NotificationType, Prisma, Role } from '@prisma/client';
import { endOfMonth, startOfMonth, subMonths } from 'date-fns';
import { AwsSesService } from 'src/AWS/aws-ses.service';
import { PaginationDto } from 'src/common/dtos/query.dto';
import { DatabaseService } from 'src/database/database.service';
import { NotificationService } from 'src/notification/notification.service';
import { EMAIL_SUBJECT } from 'src/types/email';
import { generateTechnicianApprovalEmail } from 'src/utils/email-template';
import { PaginationService } from 'src/utils/pagination';
import { formatTechnicianData } from 'src/utils/serializer';

import { SuspendUserDto } from './dto/user-suspension.dto';
import { UsersQueryDto } from './dto/usersQuery.dto';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: DatabaseService,
    private readonly paginationService: PaginationService,
    private readonly awsSesService: AwsSesService,
    private readonly notificationService: NotificationService,
  ) {}

  async getTechnicians({ role, ...paginationDto }: UsersQueryDto) {
    const { data, ...pagination } = await this.paginationService.paginate<
      'User',
      Prisma.UserGetPayload<{
        include: {
          technician: { include: { jobs: true; review: true } };
          profile: true;
        };
      }>
    >(this.prisma, {
      model: 'User',
      where: { role },
      include: {
        technician: {
          include: {
            jobs: true,
            review: true,
          },
        },
        profile: {
          select: {
            fullName: true,
            profileImage: true,
          },
        },
      },
      paginationDto,
    });

    const formattedTechnician = formatTechnicianData(data);

    return { data: formattedTechnician, pagination };
  }
  async getCustomers({ role, ...paginationDto }: UsersQueryDto) {
    const { data, ...pagination } = await this.paginationService.paginate<
      'User',
      Prisma.UserGetPayload<{
        include: {
          customer: { include: { bookings: true } };
          profile: true;
        };
      }>
    >(this.prisma, {
      model: 'User',
      where: { role },
      include: {
        profile: {
          select: {
            fullName: true,
            profileImage: true,
          },
        },
        customer: {
          include: {
            bookings: {
              select: {
                // Just selecting the ID to count later
                id: true,
              },
            },
          },
        },
      },
      paginationDto,
    });

    const formattedCustomers = data.map((user) => ({
      id: user.id,
      name: user.profile?.fullName ?? null,
      profileImage: user.profile?.profileImage ?? null,
      email: user.email,
      status: user.verified,
      jobs: user.customer ? user.customer.bookings.length : 0,
      isSuspended: user.isSuspended,
    }));

    return { data: formattedCustomers, pagination };
  }

  async getActiveJobs() {
    const jobs = await this.prisma.booking.findMany({
      where: {
        status: {
          in: [BookingStatus.IN_PROGRESS, BookingStatus.TECH_EN_ROUTE],
        },
      },
      select: {
        id: true,
        readableId: true,
        bookingDetails: { select: { location: true } },
        technician: {
          select: {
            user: {
              select: {
                id: true,
                email: true,
                profile: { select: { fullName: true, profileImage: true } },
              },
            },
          },
        },
      },
    });
    if (jobs.length) {
      return jobs.map((job) => ({
        id: job.id,
        readableId: job.readableId,
        location: job.bookingDetails.location,
        technician: {
          userId: job.technician.user.id,
          email: job.technician.user.email,
          fullName: job.technician.user.profile.fullName,
          profileImage: job.technician.user.profile.profileImage,
        },
      }));
    }
  }
  async getDashboardStats() {
    const now = new Date();
    const startOfCurrentMonth = startOfMonth(now);
    const endOfCurrentMonth = endOfMonth(now);
    const startOfPreviousMonth = startOfMonth(subMonths(now, 1));
    const endOfPreviousMonth = endOfMonth(subMonths(now, 1));

    const [
      jobStats,
      technicianStats,
      customerStats,
      revenueThisMonth,
      revenuePreviousMonth,
      jobsCompletedThisMonth,
    ] = await Promise.all([
      this.getJobStats(),
      this.getTechnicianStats(),
      this.getCustomerStats(),
      this.getRevenue(startOfCurrentMonth, endOfCurrentMonth),
      this.getRevenue(startOfPreviousMonth, endOfPreviousMonth),
      this.getCompletedJobsCount(startOfCurrentMonth, endOfCurrentMonth),
    ]);

    const revenueImprovement =
      revenuePreviousMonth > 0
        ? ((revenueThisMonth - revenuePreviousMonth) / revenuePreviousMonth) * 100
        : 100;

    return {
      jobs: jobStats.map(({ status, _count }) => ({ status, count: _count.status })),
      technicians: technicianStats.map(({ verifiedByAdmin, _count }) => ({
        verifiedByAdmin,
        count: _count.verifiedByAdmin,
      })),
      customers: customerStats,
      payments: {
        revenueThisMonth,
        jobsCompletedThisMonth,
        revenueImprovement,
      },
    };
  }

  private async getJobStats() {
    return this.prisma.booking.groupBy({
      by: ['status'],
      _count: { status: true },
    });
  }

  private async getTechnicianStats() {
    const [verifiedCount, unverifiedCount] = await Promise.all([
      this.prisma.technician.count({
        where: {
          isDeleted: false,
          verifiedByAdmin: true,
        },
      }),
      this.prisma.technician.count({
        where: {
          isDeleted: false,
          verifiedByAdmin: false,
        },
      }),
    ]);

    return [
      {
        verifiedByAdmin: false,
        _count: { verifiedByAdmin: unverifiedCount },
      },
      {
        verifiedByAdmin: true,
        _count: { verifiedByAdmin: verifiedCount },
      },
    ];
  }

  private async getCustomerStats() {
    return this.prisma.customer.count();
  }

  private async getRevenue(startDate: Date, endDate: Date) {
    const result = await this.prisma.bookingInvoice.aggregate({
      _sum: { total: true },
      where: { createdAt: { gte: startDate, lte: endDate } },
    });
    return result._sum.total || 0;
  }

  private async getCompletedJobsCount(startDate: Date, endDate: Date) {
    return this.prisma.booking.count({
      where: { status: 'COMPLETED', createdAt: { gte: startDate, lte: endDate } },
    });
  }

  async approveTechnician(userId: string) {
    const technician = await this.prisma.technician.findUnique({
      where: { userId },
      include: {
        user: {
          select: {
            email: true,
            profile: {
              select: {
                fullName: true,
              },
            },
          },
        },
      },
    });

    if (!technician) {
      throw new NotFoundException('Technician not found');
    }

    const updatedTechnician = await this.prisma.technician.update({
      where: { userId },
      data: { verifiedByAdmin: true },
      include: {
        user: {
          select: {
            email: true,
            profile: {
              select: {
                fullName: true,
              },
            },
          },
        },
      },
    });

    // Send email notification
    const technicianName = updatedTechnician.user.profile?.fullName || 'Technician';
    const emailBody = generateTechnicianApprovalEmail(technicianName);
    await this.awsSesService.sendEmail(
      updatedTechnician.user.email,
      EMAIL_SUBJECT.TECHNICIAN_APPROVED,
      emailBody,
      true,
    );

    return {
      id: updatedTechnician.id,
      email: updatedTechnician.user.email,
      name: updatedTechnician.user.profile?.fullName,
      verifiedByAdmin: updatedTechnician.verifiedByAdmin,
    };
  }

  async getTechnicianVerificationDetails(userId: string) {
    const technician = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: true,
        technician: true,
      },
    });

    if (!technician) {
      throw new NotFoundException('Technician not found');
    }

    return {
      id: technician.id,
      email: technician.email,
      phoneNumber: technician.phoneNumber,
      name: technician?.profile?.fullName,
      profileImage: technician.profile?.profileImage,
      verifiedByAdmin: technician.technician.verifiedByAdmin,
      emailVerified: technician.verified,
      skillSet: technician.technician.skillSet,
      certificatesDocs: technician.technician.certificatesDocs,
      experienceDocs: technician.technician.experienceDocs,
      location: {
        country: technician?.technician?.country,
        state: technician?.technician?.state,
        city: technician?.technician?.city,
      },
      hourlyRate: technician?.technician?.hourlyRate,
    };
  }

  async softDeleteTechnician(userId: string) {
    const technician = await this.prisma.technician.findUnique({
      where: { userId },
      include: {
        user: {
          select: {
            email: true,
            profile: {
              select: { fullName: true },
            },
          },
        },
        jobs: {
          where: {
            status: {
              in: [
                BookingStatus.BOOKING_CREATED,
                BookingStatus.BOOKING_CONFIRMED,
                BookingStatus.TECH_EN_ROUTE,
                BookingStatus.IN_PROGRESS,
              ],
            },
          },
        },
      },
    });

    if (!technician) {
      throw new NotFoundException('Technician not found');
    }

    // Check if technician has active jobs
    if (technician.jobs.length > 0) {
      throw new BadRequestException('Cannot delete technician with active jobs');
    }

    const updatedTechnician = await this.prisma.technician.update({
      where: { userId },
      data: { isDeleted: true },
      include: {
        user: {
          select: {
            email: true,
            profile: {
              select: { fullName: true },
            },
          },
        },
      },
    });

    return {
      id: updatedTechnician.id,
      email: updatedTechnician.user.email,
      name: updatedTechnician.user.profile?.fullName,
      isDeleted: updatedTechnician.isDeleted,
    };
  }

  async softDeleteCustomer(userId: string) {
    const customer = await this.prisma.customer.findUnique({
      where: { userId },
      include: {
        user: {
          select: {
            email: true,
            profile: {
              select: { fullName: true },
            },
          },
        },
        bookings: {
          where: {
            status: {
              in: [
                BookingStatus.BOOKING_CREATED,
                BookingStatus.BOOKING_CONFIRMED,
                BookingStatus.TECH_EN_ROUTE,
                BookingStatus.IN_PROGRESS,
              ],
            },
          },
        },
      },
    });

    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    // Check if customer has active bookings
    if (customer.bookings.length > 0) {
      throw new BadRequestException('Cannot delete customer with active bookings');
    }

    const updatedCustomer = await this.prisma.customer.update({
      where: { userId },
      data: { isDeleted: true },
      include: {
        user: {
          select: {
            email: true,
            profile: {
              select: { fullName: true },
            },
          },
        },
      },
    });

    return {
      id: updatedCustomer.id,
      email: updatedCustomer.user.email,
      name: updatedCustomer.user.profile?.fullName,
      isDeleted: updatedCustomer.isDeleted,
    };
  }

  async suspendUser(userId: string, adminId: string, dto: SuspendUserDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.role === 'ADMIN') {
      throw new ForbiddenException('Cannot suspend admin users');
    }

    if (user.isSuspended) {
      throw new BadRequestException('User is already suspended');
    }

    const updatedUser = await this.prisma.user.update({
      where: { id: userId },
      data: {
        isSuspended: true,
        suspendedAt: new Date(),
        suspendedBy: adminId,
        suspensionReason: dto.reason,
      },
    });

    // Send notification to the user
    await this.notificationService.createNotification({
      notifyUserId: userId,
      type: NotificationType.ACCOUNT,
      title: 'Account Suspended',
      body: `Your account has been suspended. Reason: ${dto.reason}`,
      action: NotificationAction.SUSPEND,
    });

    return updatedUser;
  }

  async unsuspendUser(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (!user.isSuspended) {
      throw new BadRequestException('User is not suspended');
    }

    const updatedUser = await this.prisma.user.update({
      where: { id: userId },
      data: {
        isSuspended: false,
        suspendedAt: null,
        suspendedBy: null,
        suspensionReason: null,
      },
    });

    // Send notification to the user
    await this.notificationService.createNotification({
      notifyUserId: userId,
      type: NotificationType.ACCOUNT,
      title: 'Account Restored',
      body: 'Your account has been restored and is now active.',
      action: NotificationAction.UNSUSPEND,
    });

    return updatedUser;
  }

  async getSuspendedUsers(paginationDto: PaginationDto) {
    const { data, ...pagination } = await this.paginationService.paginate<
      'User',
      Prisma.UserGetPayload<{
        include: {
          technician: { include: { jobs: true; review: true } };
          customer: { include: { bookings: true } };
          profile: true;
        };
      }>
    >(this.prisma, {
      model: 'User',
      where: {
        isSuspended: true,
        role: {
          in: [Role.TECHNICIAN, Role.CUSTOMER],
        },
      },
      include: {
        technician: {
          include: {
            jobs: true,
            review: true,
          },
        },
        customer: {
          include: {
            bookings: {
              select: {
                id: true,
              },
            },
          },
        },
        profile: {
          select: {
            fullName: true,
            profileImage: true,
          },
        },
      },
      paginationDto,
    });

    const formattedUsers = data.map((user) => ({
      id: user.id,
      name: user.profile?.fullName ?? null,
      profileImage: user.profile?.profileImage ?? null,
      email: user.email,
      role: user.role,
      status: user.verified,
      jobs:
        user.role === Role.TECHNICIAN
          ? (user.technician?.jobs.length ?? 0)
          : (user.customer?.bookings.length ?? 0),
      isSuspended: user.isSuspended,
      suspendedAt: user.suspendedAt,
      suspensionReason: user.suspensionReason,
    }));

    return { data: formattedUsers, pagination };
  }
}
