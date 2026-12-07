import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  BookingStatus,
  NotificationAction,
  NotificationType,
  Offer,
  OfferStatus,
  Prisma,
} from '@prisma/client';
import { ChatService } from 'src/chat/chat.service';
import { PaginationDto } from 'src/common/dtos/query.dto';
import { Offer_Status } from 'src/common/enums/offer';
import { Config } from 'src/constants/config';
import { APP_ERRORS } from 'src/constants/errors/app';
import { BOOKING_ERRORS } from 'src/constants/errors/Booking';
import { BOOKING_SUCCESS } from 'src/constants/success/booking';
import { FE_SUB_URL } from 'src/constants/url';
import { DatabaseService } from 'src/database/database.service';
import { NotificationService } from 'src/notification/notification.service';
import { NOTIFICATION_MESSAGE } from 'src/types/notification';
import { UserDetail } from 'src/users/entity/user.entity';
import { PaginationService } from 'src/utils/pagination';
import { SerializeHttpResponse } from 'src/utils/serializer';

import { ActionOfferDto } from './dto/action-offer.dto';
import { CreateOfferDto } from './dto/create-offer.dto';
import { UpdateDto } from './dto/update-offer.dto';

@Injectable()
export class OfferService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly notificationService: NotificationService,
    private readonly paginationService: PaginationService,
    private readonly configService: ConfigService,
    private readonly chatService: ChatService,
  ) {}

  async createOffer(dto: CreateOfferDto) {
    const dbOffer = await this.getOfferByCondition(
      {
        technician: { userId: dto.userId },
        bookingId: dto.bookingId,
      },
      {},
    );

    if (dbOffer) {
      return SerializeHttpResponse({}, HttpStatus.CONFLICT, APP_ERRORS.DUPLICATE_ENTRY);
    }

    const arrivalDateTime = new Date(dto.arrivalDateTime);
    const arrivalDateTimeUtc = new Date(
      arrivalDateTime.getUTCFullYear(),
      arrivalDateTime.getUTCMonth(),
      arrivalDateTime.getUTCDate(),
      arrivalDateTime.getUTCHours(),
      arrivalDateTime.getUTCMinutes(),
      arrivalDateTime.getUTCSeconds(),
    );

    const response = await this.databaseService.offer.create({
      data: {
        arrivalDateTime: arrivalDateTimeUtc,
        pricingType: dto.pricingType,
        ...(dto.price ? { price: dto.price } : dto.hourlyRate && { hourlyRate: dto.hourlyRate }),
        note: dto.note,
        booking: { connect: { id: dto.bookingId } },
        technician: { connect: { userId: dto.userId } },
      },
      include: { booking: { include: { customer: true } } },
    });

    this.notificationService.createNotification({
      notifyUserId: response.booking.customer.userId,
      title: NOTIFICATION_MESSAGE.OFFER_CREATED(
        response?.booking.customer.userId ?? '',
        dto.fullName,
      ),
      body: '',
      link: `${this.configService.get<string>(Config.FRONTEND_URL)}${FE_SUB_URL.BOOKING}/${response.bookingId}${FE_SUB_URL.TECH_AVAILABLE}`,
      type: NotificationType.BOOKING,
      action: NotificationAction.TRACK_ORDER,
    });
    return SerializeHttpResponse(
      { data: { offer: response } },
      HttpStatus.CREATED,
      BOOKING_SUCCESS.OFFER_CREATED,
    );
  }

  async getOfferByCondition(condition: Prisma.OfferWhereInput, include: Prisma.OfferInclude) {
    return await this.databaseService.offer.findFirst({
      where: condition,
      include,
    });
  }

  async getOfferById(id: string) {
    const offer = await this.databaseService.offer.findUnique({
      where: { id },
    });

    if (!offer) {
      return SerializeHttpResponse({}, HttpStatus.NOT_FOUND, APP_ERRORS.NOT_FOUND('Offer'));
    }
    return SerializeHttpResponse(
      { data: { offer } },
      HttpStatus.OK,
      BOOKING_SUCCESS.OFFER_RETRIEVED,
    );
  }

  async getAllUserOffers(user: UserDetail, paginationDto: PaginationDto) {
    const { data: offers, ...rest } = await this.paginationService.paginate<'Offer', Offer>(
      this.databaseService,
      {
        model: 'Offer',
        where: { technician: { userId: user.id } },
        include: { technician: true, booking: { include: { customer: true } } },
        paginationDto,
      },
    );

    return { offers: offers, ...rest };
  }

  async updateOffer(id: string, dto: UpdateDto) {
    const dbOffer = await this.getOfferByCondition({ id, technician: { userId: dto.userId } }, {});
    if (!dbOffer) {
      return SerializeHttpResponse({}, HttpStatus.NOT_FOUND, APP_ERRORS.NOT_FOUND('Offer'));
    }
    if (dbOffer.status === OfferStatus.ACCEPTED) {
      return SerializeHttpResponse({}, HttpStatus.CONFLICT, BOOKING_ERRORS.ACCEPTED_OFFER);
    }

    const offer = await this.databaseService.offer.update({
      where: { id },
      data: { ...dto },
    });
    return SerializeHttpResponse({ data: { offer } }, HttpStatus.OK, BOOKING_SUCCESS.OFFER_CREATED);
  }

  async offerAction(offerActionDto: ActionOfferDto) {
    const { userId, action, offerId } = offerActionDto;

    const dbOffer = await this.getOfferByCondition(
      { id: offerId, booking: { customer: { userId } } },
      { booking: true },
    );
    if (!dbOffer) {
      return SerializeHttpResponse({}, HttpStatus.NOT_FOUND, APP_ERRORS.NOT_FOUND('Offer'));
    }

    if (dbOffer.status === OfferStatus.ACCEPTED) {
      return SerializeHttpResponse({}, HttpStatus.CONFLICT, BOOKING_ERRORS.ACCEPTED_OFFER);
    }

    if (
      dbOffer.booking.status !== BookingStatus.BOOKING_CANCELED &&
      dbOffer.booking.status !== BookingStatus.BOOKING_CREATED
    ) {
      return SerializeHttpResponse({}, HttpStatus.CONFLICT, BOOKING_ERRORS.CONFIRMED_BOOKING);
    }

    const where: Prisma.OfferWhereUniqueInput = { id: offerId };
    let message, data: Prisma.OfferUpdateInput;

    switch (action) {
      case Offer_Status.ACCEPT: {
        data = {
          status: OfferStatus.ACCEPTED,
          booking: {
            update: {
              data: { technicianId: dbOffer.technicianId, status: BookingStatus.BOOKING_CONFIRMED },
            },
          },
        };
        message = 'Offer accepted';
        break;
      }
      case Offer_Status.DECLINE: {
        data = {
          status: OfferStatus.DECLINED,
        };
        message = 'Offer declined';

        break;
      }
      default: {
        message = 'no action preformed';
      }
    }

    const offer = await this.databaseService.offer.update({
      where,
      data,
      include: {
        technician: {
          select: { userId: true, user: { select: { profile: { select: { fullName: true } } } } },
        },
        booking: { select: { customer: { select: { user: { select: { profile: true } } } } } },
      },
    });

    if (offer?.status == OfferStatus.ACCEPTED) {
      await this.databaseService.offer.deleteMany({
        where: { bookingId: dbOffer.bookingId, id: { not: offerId } },
      });
      this.chatService.findOrCreateChat(userId, offer.technician.userId, dbOffer.bookingId);
      this.notificationService.createNotification({
        notifyUserId: offer.technician.userId,
        title: NOTIFICATION_MESSAGE.OFFER_ACCEPTED(
          offer.bookingId,
          offer.booking?.customer?.user?.profile?.fullName ?? '',
        ),
        body: '',
        link: `${this.configService.get<string>(Config.FRONTEND_URL)}${FE_SUB_URL.TRACK_ACCEPTED_JOB.replace('{id}', offer.bookingId)}`,
        type: NotificationType.BOOKING,
        action: NotificationAction.STATUS,
      });
    }

    return SerializeHttpResponse({ data: offer }, HttpStatus.OK, message);
  }
  async deleteOffer(id: string, user: UserDetail) {
    const dbOffer = await this.getOfferByCondition({ id, technician: { userId: user.id } }, {});
    if (!dbOffer) {
      return SerializeHttpResponse({}, HttpStatus.NOT_FOUND, APP_ERRORS.NOT_FOUND('Offer'));
    }
    if (dbOffer.status === OfferStatus.ACCEPTED) {
      return SerializeHttpResponse({}, HttpStatus.CONFLICT, BOOKING_ERRORS.ACCEPTED_OFFER);
    }

    await this.databaseService.offer.delete({
      where: { id },
    });
    return SerializeHttpResponse({}, HttpStatus.OK, BOOKING_SUCCESS.OFFER_DELETED);
  }
}
