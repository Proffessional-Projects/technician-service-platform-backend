import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  Booking,
  BookingStatus,
  NotificationAction,
  NotificationType,
  OfferStatus,
  Prisma,
  Role,
  ServiceCategory,
  Urgency,
  User,
} from '@prisma/client';
import { BookingActionDto, CancelBookingDto } from 'src/booking/dto/booking-action.dto';
import { ChatEvents } from 'src/chat/enums/chat.events';
import { PaginationDto } from 'src/common/dtos/query.dto';
import { Booking_Action } from 'src/common/enums/booking';
import { Config } from 'src/constants/config';
import { APP_ERRORS } from 'src/constants/errors/app';
import { AUTH_ERRORS } from 'src/constants/errors/auth';
import { BOOKING_ERRORS } from 'src/constants/errors/Booking';
import { BOOKING_SUCCESS } from 'src/constants/success/booking';
import { FE_SUB_URL } from 'src/constants/url';
import { DatabaseService } from 'src/database/database.service';
import { NotificationService } from 'src/notification/notification.service';
import { OfferService } from 'src/offer/offer.service';
import { NOTIFICATION_MESSAGE } from 'src/types/notification';
import { PrismaWhereType } from 'src/types/prisma.types';
import { UserDetail } from 'src/users/entity/user.entity';
import { PaginationService } from 'src/utils/pagination';
import { serializeBookings, SerializeHttpResponse } from 'src/utils/serializer';

import { BookingPaginationDebounceDto, BookingPaginationDto } from './dto/booking-pagination.dto';
import { CreateBookingDto } from './dto/create-booking.dto';
import { MakeOfferDto } from './dto/make-offer.dto';
import { OfferActionDto } from './dto/offer-action.dto';
import { UpdateOfferDto } from './dto/update-offer.dto';

@Injectable()
export class BookingService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly paginationService: PaginationService,
    private readonly notificationService: NotificationService,
    private readonly offerService: OfferService,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async create(createBookingDto: CreateBookingDto, user: User) {
    const createdJob = await this.databaseService.booking.create({
      data: {
        bookingDetails: { ...createBookingDto.bookingDetails },
        customer: { connectOrCreate: { create: { userId: user.id }, where: { userId: user.id } } },
      },
    });

    return SerializeHttpResponse(createdJob, HttpStatus.CREATED, 'Job created successfully');
  }

  async findAll(user: User, paginationDto: BookingPaginationDto) {
    const isAdmin = user.role === 'ADMIN';
    const where: PrismaWhereType<'Booking'> = isAdmin
      ? {}
      : user.role === Role.CUSTOMER
        ? {
            customer: { userId: user.id },
            ...(paginationDto.status ? { status: paginationDto.status } : {}),
          }
        : {
            OR: [
              {
                ...(paginationDto.status && paginationDto.status !== BookingStatus.BOOKING_CANCELED
                  ? { technician: { userId: user.id }, status: paginationDto.status }
                  : {}),
                ...(!paginationDto.status ? { technician: { userId: user.id } } : {}),
              },
              ...(paginationDto.status === BookingStatus.BOOKING_CANCELED
                ? [
                    {
                      cancellations: {
                        some: {
                          technician: { userId: user.id },
                          canceledBy: Role.TECHNICIAN,
                        },
                      },
                    },
                  ]
                : []),
            ],
          };

    const { data: bookings, ...rest } = await this.paginationService.paginate<'Booking', Booking>(
      this.databaseService,
      {
        model: 'Booking',
        where,
        include: {
          review: true,
          bookingInvoice: true,
          customer: {
            include: { user: { select: { profile: true } } },
          },
          technician: {
            include: { user: { include: { profile: true } } },
          },
        },
        paginationDto,
      },
    );
    // normalize technician.user.profile to technician object
    const serializedBookings = serializeBookings(bookings);

    return SerializeHttpResponse(
      { bookings: serializedBookings, ...rest },
      HttpStatus.OK,
      'Bookings retrieved successfully',
    );
  }

  async findAllDebounce(user: User, paginationDto: BookingPaginationDebounceDto) {
    const isAdmin = user.role === 'ADMIN';
    const searchUpper = paginationDto?.search?.toUpperCase() ?? '';
    const matchingUrgency = searchUpper
      ? Object.values(Urgency).find((urgency) => urgency.includes(searchUpper))
      : '';
    const matchingServiceCategory = searchUpper
      ? Object.values(ServiceCategory).find((category) => category.includes(searchUpper))
      : '';

    const searchConditions: Record<string, unknown>[] = [
      {
        machineryType: { contains: searchUpper, mode: 'insensitive' },
      },
      {
        notes: { contains: searchUpper, mode: 'insensitive' },
      },
    ];

    if (matchingUrgency) {
      searchConditions.push({
        urgency: { in: [matchingUrgency] },
      });
    }

    if (matchingServiceCategory) {
      searchConditions.push({
        serviceCategory: { in: [matchingServiceCategory] },
      });
    }

    const where: PrismaWhereType<'Booking'> = isAdmin
      ? {}
      : user.role === Role.CUSTOMER
        ? {
            customer: { userId: user.id },
            ...(paginationDto.status ? { status: paginationDto.status } : {}),
            bookingDetails: {
              is: {
                OR: searchConditions,
              },
            },
          }
        : {
            OR: [
              {
                ...(paginationDto.status && paginationDto.status !== BookingStatus.BOOKING_CANCELED
                  ? { technician: { userId: user.id }, status: paginationDto.status }
                  : {}),
                ...(!paginationDto.status ? { technician: { userId: user.id } } : {}),
              },
              ...(paginationDto.status === BookingStatus.BOOKING_CANCELED
                ? [
                    {
                      cancellations: {
                        some: {
                          technician: { userId: user.id },
                          canceledBy: Role.TECHNICIAN,
                        },
                      },
                    },
                  ]
                : []),
            ],
            bookingDetails: {
              is: {
                OR: searchConditions,
              },
            },
          };

    const { data: bookings, ...rest } = await this.paginationService.paginate<'Booking', Booking>(
      this.databaseService,
      {
        model: 'Booking',
        where,
        include: {
          review: true,
          bookingInvoice: true,
          customer: {
            include: { user: { select: { profile: true } } },
          },
          technician: {
            include: { user: { include: { profile: true } } },
          },
        },
        paginationDto,
      },
    );
    // normalize technician.user.profile to technician object
    const serializedBookings = serializeBookings(bookings);

    return SerializeHttpResponse(
      { bookings: serializedBookings, ...rest },
      HttpStatus.OK,
      'Bookings retrieved successfully',
    );
  }

  async findOne(id: string, user: UserDetail) {
    const { id: userId, role } = user;
    const booking = await this.databaseService.booking.findFirst({
      where: {
        id,
        ...(role === Role.CUSTOMER
          ? { customer: { userId } }
          : role === Role.TECHNICIAN
            ? {
                OR: [
                  {
                    AND: [
                      {
                        status: {
                          notIn: [BookingStatus.BOOKING_CREATED, BookingStatus.BOOKING_CANCELED],
                        },
                      },
                      { technician: { userId } },
                    ],
                  },
                  {
                    status: { in: [BookingStatus.BOOKING_CREATED, BookingStatus.BOOKING_CANCELED] },
                  },
                ],
              }
            : {}),
      },
      include: {
        review: true,
        technician: { include: { user: { include: { profile: true } } } },
        customer: { include: { user: { include: { profile: true } } } },
        bookingInvoice: true,
        offers: {
          where: {
            ...(role == Role.TECHNICIAN
              ? { technician: { userId } }
              : { status: OfferStatus.ACCEPTED }),
          },
        },
        chat: {
          where: {
            isDeleted: false,
            bookingId: id,
            OR: [{ customerUserId: userId }, { technicianUserId: userId }],
          },
        },
      },
    });

    if (!booking) {
      return SerializeHttpResponse(null, HttpStatus.NOT_FOUND, APP_ERRORS.NOT_FOUND('Booking'));
    }

    const serializedBooking = serializeBookings([booking]);
    const payload = { ...serializedBooking[0] };
    // Order summary
    if (
      booking.status === BookingStatus.PENDING_PAYMENT ||
      booking.status === BookingStatus.COMPLETED
    ) {
      const invoice = await this.databaseService.bookingInvoice.findFirstOrThrow({
        where: { bookingId: id },
      });

      payload['invoice'] = invoice;
    }

    return SerializeHttpResponse(payload, HttpStatus.OK, BOOKING_SUCCESS.RETRIEVED);
  }

  async update(id: string, updateBookingDto: Prisma.BookingUpdateInput, userId: string) {
    const validBooking = await this.databaseService.booking.findFirst({
      where: { AND: [{ id }, { customer: { userId } }] },
    });

    if (!validBooking) SerializeHttpResponse(null, HttpStatus.FORBIDDEN, APP_ERRORS.FORBIDDEN);

    const updateData = Object.entries(updateBookingDto).reduce((acc, [key, value]) => {
      if (typeof value === 'object' && value !== null) {
        acc[key] = { update: value };
      } else {
        acc[key] = value;
      }
      return acc;
    }, {});

    const updatedData = await this.databaseService.booking.update({
      where: { id },
      data: updateData,
    });
    return SerializeHttpResponse(updatedData, HttpStatus.OK, 'Booking updated successfully');
  }

  async remove(id: string) {
    await this.databaseService.booking.delete({ where: { id } });
    return SerializeHttpResponse(null, HttpStatus.OK, 'Booking deleted successfully');
  }

  async findAvailableJobs(user: UserDetail, paginationDto: PaginationDto) {
    const { data: availableJobs, ...rest } = await this.paginationService.paginate<
      'Booking',
      Booking
    >(this.databaseService, {
      model: 'Booking',
      where: {
        status: BookingStatus.BOOKING_CREATED,
        offers: { none: { technician: { userId: user.id } } },
        rejectedBy: { none: { technician: { userId: user.id } } },
        cancellations: { none: { technician: { userId: user.id } } },
        bookingDetails: {
          is: {
            country: user.technician?.country,
            state: user.technician?.state,
            city: user.technician?.city,
            serviceCategory: { in: user.technician?.skillSet },
          },
        },
      },
      include: {
        customer: { include: { user: { select: { profile: { select: { fullName: true } } } } } },
      },
      paginationDto,
    });

    return SerializeHttpResponse(
      { availableJobs, ...rest },
      HttpStatus.OK,
      'Jobs retrieved successfully',
    );
  }

  async findAvailableJobsDebounce(user: UserDetail, paginationDto: BookingPaginationDebounceDto) {
    // Check if search term is contained in any enum values (case insensitive)
    const searchUpper = paginationDto?.search?.toUpperCase() ?? '';
    const matchingUrgency = searchUpper
      ? Object.values(Urgency).find((urgency) => urgency.includes(searchUpper))
      : '';
    const matchingServiceCategory = searchUpper
      ? Object.values(ServiceCategory).find((category) => category.includes(searchUpper))
      : '';

    const searchConditions: Record<string, unknown>[] = [
      {
        machineryType: { contains: searchUpper, mode: 'insensitive' },
      },
      {
        notes: { contains: searchUpper, mode: 'insensitive' },
      },
    ];
    // Only add enum conditions if the search term matches an enum value
    if (matchingUrgency) {
      searchConditions.push({
        urgency: { in: [matchingUrgency] },
      });
    }

    if (matchingServiceCategory) {
      searchConditions.push({
        serviceCategory: { in: [matchingServiceCategory] },
      });
    }

    const { data: availableJobs, ...rest } = await this.paginationService.paginate<
      'Booking',
      Booking
    >(this.databaseService, {
      model: 'Booking',
      where: {
        status: BookingStatus.BOOKING_CREATED,
        offers: { none: { technician: { userId: user.id } } },
        rejectedBy: { none: { technician: { userId: user.id } } },
        cancellations: { none: { technician: { userId: user.id } } },
        bookingDetails: {
          is: {
            country: user.technician?.country,
            state: user.technician?.state,
            city: user.technician?.city,
            serviceCategory: { in: user.technician?.skillSet },
            OR: searchConditions,
          },
        },
      },
      include: {
        customer: { include: { user: { select: { profile: { select: { fullName: true } } } } } },
      },
      paginationDto,
    });

    return SerializeHttpResponse(
      { availableJobs, ...rest },
      HttpStatus.OK,
      'Jobs retrieved successfully',
    );
  }

  async getAllRequestBookings(user: UserDetail, paginationDto: PaginationDto) {
    const { data: bookings, ...rest } = await this.paginationService.paginate<'Booking', Booking>(
      this.databaseService,
      {
        model: 'Booking',
        where: {
          status: BookingStatus.BOOKING_CREATED,
          offers: { some: { technician: { userId: user.id } } },
        },
        include: {
          technician: true,
          offers: { where: { technician: { userId: user.id } } },
          customer: { include: { user: { select: { profile: true } } } },
        },
        paginationDto,
      },
    );
    return SerializeHttpResponse({ bookings, ...rest }, HttpStatus.OK, BOOKING_SUCCESS.RETRIEVED);
  }

  async getAllRequestBookingsDebounce(
    user: UserDetail,
    paginationDto: BookingPaginationDebounceDto,
  ) {
    const searchUpper = paginationDto?.search?.toUpperCase() ?? '';
    const matchingUrgency = searchUpper
      ? Object.values(Urgency).find((urgency) => urgency.includes(searchUpper))
      : '';
    const matchingServiceCategory = searchUpper
      ? Object.values(ServiceCategory).find((category) => category.includes(searchUpper))
      : '';

    const searchConditions: Record<string, unknown>[] = [
      {
        machineryType: { contains: searchUpper, mode: 'insensitive' },
      },
      {
        notes: { contains: searchUpper, mode: 'insensitive' },
      },
    ];

    if (matchingUrgency) {
      searchConditions.push({
        urgency: { in: [matchingUrgency] },
      });
    }

    if (matchingServiceCategory) {
      searchConditions.push({
        serviceCategory: { in: [matchingServiceCategory] },
      });
    }

    const { data: bookings, ...rest } = await this.paginationService.paginate<'Booking', Booking>(
      this.databaseService,
      {
        model: 'Booking',
        where: {
          status: BookingStatus.BOOKING_CREATED,
          offers: { some: { technician: { userId: user.id } } },
          bookingDetails: {
            is: {
              OR: searchConditions,
            },
          },
        },
        include: {
          technician: true,
          offers: { where: { technician: { userId: user.id } } },
          customer: { include: { user: { select: { profile: true } } } },
        },
        paginationDto,
      },
    );
    return SerializeHttpResponse({ bookings, ...rest }, HttpStatus.OK, BOOKING_SUCCESS.RETRIEVED);
  }

  async bookingAction(bookingActionDto: BookingActionDto, user: UserDetail) {
    const { id: userId, profile } = user;
    const { action, jobId, location } = bookingActionDto;
    const technician = user?.technician;
    const where: Prisma.BookingWhereUniqueInput = { id: jobId, technician: { userId } };
    let message, data: Prisma.BookingUpdateInput;

    switch (action) {
      case Booking_Action.EN_ROUTE: {
        const userTechnician = await this.databaseService.user.findFirst({
          where: { id: userId },
          include: { technician: true },
        });
        if (!userTechnician) {
          return SerializeHttpResponse({}, HttpStatus.NOT_FOUND, AUTH_ERRORS.USER_NOT_FOUND);
        }
        data = {
          status: BookingStatus.TECH_EN_ROUTE,
          offers: {
            updateMany: {
              data: { location },
              where: { bookingId: jobId, technicianId: userTechnician.technician.id },
            },
          },
        };
        message = BOOKING_SUCCESS.TECH_EN_ROUTE;
        break;
      }
      case Booking_Action.IN_PROGRESS: {
        data = {
          status: BookingStatus.IN_PROGRESS,
        };
        message = BOOKING_SUCCESS.IN_PROGRESS;
        break;
      }
      case Booking_Action.COMPLETED: {
        data = {
          status: BookingStatus.PENDING_PAYMENT,
        };
        message = BOOKING_SUCCESS.PENDING_PAYMENT;

        break;
      }
      case Booking_Action.REJECT: {
        data = {
          rejectedBy: {
            create: {
              technician: { connect: { userId } },
            },
          },
          // remove offer on this job by the technician
          offers: {
            delete: [
              {
                technicianId_bookingId: {
                  technicianId: technician.id,
                  bookingId: jobId,
                },
              },
            ],
          },
        };

        const existingOffer = await this.offerService.getOfferByCondition(
          {
            technicianId: technician.id,
            bookingId: jobId,
          },
          {},
        );

        if (!existingOffer) {
          delete data['offers'];
        }
        delete where['technician'];
        message = BOOKING_SUCCESS.BOOKING_REJECTED;

        break;
      }
      default: {
        data = {};
        message = 'no action preformed';
      }
    }

    const booking = await this.databaseService.booking.update({
      where,
      data,
      include: { customer: true },
    });

    if (!booking) {
      return SerializeHttpResponse({}, HttpStatus.NOT_FOUND, APP_ERRORS.NOT_FOUND('Booking'));
    }

    this.notificationService.createNotification({
      notifyUserId: booking.customer.userId,
      title: NOTIFICATION_MESSAGE.BOOKING_ACTION(booking.id, profile.fullName, action),
      body: '',
      link: `${this.configService.get<string>(Config.FRONTEND_URL)}${FE_SUB_URL.BOOKING}/${booking.id}`,
      type: NotificationType.BOOKING,
      action: NotificationAction.TRACK_ORDER,
    });
    return SerializeHttpResponse(booking, HttpStatus.OK, message);
  }

  async CancelBooking(bookingActionDto: CancelBookingDto, user: UserDetail) {
    const { id: userId, role, profile } = user;
    const { id, reason, isCancel } = bookingActionDto;

    const where: Prisma.BookingWhereUniqueInput = {
      id,
      OR: [{ customer: { userId } }, { technician: { userId } }],
    };
    const dbBooking = await this.databaseService.booking.findFirst({ where });
    if (!dbBooking) {
      return SerializeHttpResponse({}, HttpStatus.NOT_FOUND, APP_ERRORS.NOT_FOUND('Booking'));
    }
    const data: Prisma.BookingUpdateInput = {
      status: BookingStatus.BOOKING_CREATED,
      chat: { update: { isDeleted: true } },
      technician: { disconnect: true },
      offers: { deleteMany: { bookingId: dbBooking.id } },
      cancellations: {
        create: { technicianId: dbBooking.technicianId, canceledBy: role, reason: reason },
      },
    };
    if (role === Role.CUSTOMER) {
      where['status'] = { in: [BookingStatus.BOOKING_CONFIRMED, BookingStatus.BOOKING_CREATED] };
      if (isCancel) {
        data['status'] = BookingStatus.BOOKING_CANCELED;
      }
      if (dbBooking.status == BookingStatus.BOOKING_CREATED) {
        delete data['technician'];
        delete data['cancellations'];
        delete data['chat'];
        if (!isCancel) {
          delete data['offers'];
        }
      }
    } else {
      where['status'] = { in: [BookingStatus.BOOKING_CONFIRMED, BookingStatus.TECH_EN_ROUTE] };
    }

    const booking = await this.databaseService.booking.update({
      where,
      data,
      include: {
        chat: { select: { id: true } },
        customer: true,
        technician: { include: { user: true } },
      },
    });

    if (!booking) {
      return SerializeHttpResponse({}, HttpStatus.FORBIDDEN, BOOKING_ERRORS.CANCEL_ACTION);
    }

    if (data.chat) {
      this.eventEmitter.emit(ChatEvents.CHAT_DELETED, { id: booking.chat.id });
    }

    const notifyUserId =
      role === Role.CUSTOMER
        ? booking.technician?.userId // Notify technician if canceled by customer
        : booking.customer?.userId; // Notify customer if canceled by technician

    if (notifyUserId) {
      this.notificationService.createNotification({
        notifyUserId,
        title: NOTIFICATION_MESSAGE.BOOKING_CANCEL(booking.id, profile?.fullName ?? ''),
        body: `Your booking has been canceled.`,
        link: `${this.configService.get<string>(Config.FRONTEND_URL)}${FE_SUB_URL.BOOKING}/${booking.id}`,
        type: NotificationType.BOOKING,
        action: NotificationAction.TRACK_ORDER,
      });
    }

    return SerializeHttpResponse(booking, HttpStatus.OK, BOOKING_SUCCESS.BOOKING_CANCEL);
  }

  async createOffer(makeOfferDto: MakeOfferDto, user: UserDetail) {
    const booking = await this.databaseService.booking.findFirst({
      where: { id: makeOfferDto.bookingId },
    });
    if (!booking) {
      return SerializeHttpResponse({}, HttpStatus.NOT_FOUND, APP_ERRORS.NOT_FOUND('Booking'));
    }
    if (
      booking.status !== BookingStatus.BOOKING_CANCELED &&
      booking.status !== BookingStatus.BOOKING_CREATED
    ) {
      return SerializeHttpResponse(
        {},
        HttpStatus.FORBIDDEN,
        BOOKING_ERRORS.BOOKING_ALREADY_CONFIRMED,
      );
    }
    return await this.offerService.createOffer({
      ...makeOfferDto,
      userId: user.id,
      fullName: user.profile.fullName,
    });
  }

  async updateOffer(offerId: string, updateDto: UpdateOfferDto, user: UserDetail) {
    return await this.offerService.updateOffer(offerId, { ...updateDto, userId: user.id });
  }

  async offerAction(offerActionDto: OfferActionDto, user: UserDetail) {
    return await this.offerService.offerAction({ ...offerActionDto, userId: user.id });
  }

  async getBookingOffersOld(id: string, user: UserDetail) {
    const booking = await this.databaseService.booking.findFirst({
      where: {
        id,
        customer: { userId: user.id },
        status: {
          in: [BookingStatus.BOOKING_CANCELED, BookingStatus.BOOKING_CREATED],
        },
      },
      include: {
        offers: {
          where: { status: undefined },
          include: {
            technician: {
              select: {
                user: { select: { profile: { select: { fullName: true, profileImage: true } } } },
              },
            },
          },
        },
      },
    });
    return SerializeHttpResponse(
      { data: { booking } },
      HttpStatus.OK,
      BOOKING_SUCCESS.OFFER_RETRIEVED,
    );
  }

  async getBookingOffers(id: string, user: UserDetail) {
    const booking = await this.databaseService.booking.findFirst({
      where: {
        id,
        customer: { userId: user.id },
        status: {
          not: BookingStatus.BOOKING_CANCELED,
        },
      },
      include: {
        offers: {
          where: { status: undefined },
          include: {
            technician: {
              select: {
                id: true,
                user: {
                  select: {
                    profile: { select: { fullName: true, profileImage: true } },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!booking) {
      return SerializeHttpResponse(null, HttpStatus.NOT_FOUND, APP_ERRORS.NOT_FOUND('booking'));
    }

    if (booking.status !== BookingStatus.BOOKING_CREATED) {
      return SerializeHttpResponse(
        { data: { booking } },
        HttpStatus.OK,
        BOOKING_ERRORS.CONFIRMED_BOOKING,
      );
    }

    // Extract technician IDs from the offers.
    const technicianIds = booking.offers.map((offer) => offer.technician.id);

    // Aggregate reviews to calculate average rating and count for each technician.
    const ratingsAggregation = await this.databaseService.review.groupBy({
      by: ['technicianId'],
      _avg: { rating: true },
      _count: { rating: true },
      where: { technicianId: { in: technicianIds } },
    });

    // Map for quick lookup: technicianId => { averageRating, reviewCount }
    const ratingsMap = ratingsAggregation.reduce(
      (acc, item) => {
        acc[item.technicianId] = {
          averageRating: item._avg.rating !== null ? parseFloat(item._avg.rating.toFixed(1)) : 0,
          reviewCount: item._count.rating,
        };
        return acc;
      },
      {} as Record<string, { averageRating: number; reviewCount: number }>,
    );

    // Merge aggregation data into each offer's technician.
    const offersWithRating = booking.offers.map((offer) => {
      const ratingData = ratingsMap[offer.technician.id] || { averageRating: 0, reviewCount: 0 };
      return {
        ...offer,
        technician: {
          ...offer.technician,
          ...ratingData,
        },
      };
    });

    const bookingWithRatings = {
      ...booking,
      offers: offersWithRating,
    };

    return SerializeHttpResponse(
      { data: { booking: bookingWithRatings } },
      HttpStatus.OK,
      BOOKING_SUCCESS.OFFER_RETRIEVED,
    );
  }
}
