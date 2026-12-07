import {
  Body,
  ClassSerializerInterceptor,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBody,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiInternalServerErrorResponse,
  ApiOkResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { BookingStatus, Role } from '@prisma/client';
import { Auth } from 'src/common/decorators/auth.decorator';
import { PaginationDecorator } from 'src/common/decorators/pagination.decorator';
import { Roles } from 'src/common/decorators/role.decorator';
import { PaginationDto } from 'src/common/dtos/query.dto';
import { ICustomRequest } from 'src/common/interfaces/custom-request';
import { APP_ERRORS } from 'src/constants/errors/app';
import { OfferService } from 'src/offer/offer.service';

import { BookingService } from './booking.service';
import { BookingActionDto, CancelBookingDto } from './dto/booking-action.dto';
import { BookingPaginationDebounceDto, BookingPaginationDto } from './dto/booking-pagination.dto';
import { CreateBookingDto } from './dto/create-booking.dto';
import { MakeOfferDto } from './dto/make-offer.dto';
import { OfferActionDto } from './dto/offer-action.dto';
import { UpdateBookingDto } from './dto/update-booking.dto';
import { UpdateOfferDto } from './dto/update-offer.dto';
import { BookingActionEntity } from './entities/acceptBooking.entity';
import { BookingEntity } from './entities/booking.entity';

@UseInterceptors(ClassSerializerInterceptor)
@Roles(Role.ADMIN)
// @UseGuards(JwtAuthGuard, RolesGuard)
@Auth()
@Controller('booking')
@ApiCookieAuth()
@ApiForbiddenResponse({ description: 'UNAUTHORIZED_REQUEST' })
@ApiUnprocessableEntityResponse({ description: 'BAD_REQUEST' })
@ApiInternalServerErrorResponse({ description: APP_ERRORS.INTERNAL_SERVER_ERROR })
export class BookingController {
  constructor(
    private readonly bookingService: BookingService,
    private readonly offerService: OfferService,
  ) {}

  @Post('create')
  @Roles(Role.CUSTOMER)
  @ApiCreatedResponse({ description: 'Success response from created booking', type: BookingEntity })
  async create(@Body() createBookingDto: CreateBookingDto, @Req() req: ICustomRequest) {
    return this.bookingService.create(createBookingDto, req.user);
  }

  @Post('booking-action')
  @Roles(Role.TECHNICIAN)
  async jobAction(@Body() bookingActionDto: BookingActionDto, @Req() req: ICustomRequest) {
    return new BookingActionEntity(
      await this.bookingService.bookingAction(bookingActionDto, req.user),
    );
  }

  @Patch('cancel')
  @Roles(Role.CUSTOMER, Role.TECHNICIAN)
  async cancelRequest(@Body() cancelBookingDto: CancelBookingDto, @Req() req: ICustomRequest) {
    return new BookingActionEntity(
      await this.bookingService.CancelBooking(cancelBookingDto, req.user),
    );
  }

  @Get('all')
  @Roles(Role.CUSTOMER, Role.TECHNICIAN)
  @PaginationDecorator([{ name: 'status', enum: BookingStatus, required: false }])
  async findAll(@Req() req: ICustomRequest, @Query() query: BookingPaginationDto) {
    const user = {
      ...req.user,
      isSuspended: false,
      suspendedAt: null,
      suspendedBy: null,
      suspensionReason: null,
    };
    return this.bookingService.findAll(user, query);
  }

  @Get('all-debounce')
  @Roles(Role.CUSTOMER, Role.TECHNICIAN)
  @PaginationDecorator([
    { name: 'status', enum: BookingStatus, required: false },
    {
      name: 'search',
      type: String,
      required: false,
      description: 'Search from Machine Type, Urgency, Service Category, Notes',
    },
  ])
  async findAllDebounce(@Req() req: ICustomRequest, @Query() query: BookingPaginationDebounceDto) {
    const user = {
      ...req.user,
      isSuspended: false,
      suspendedAt: null,
      suspendedBy: null,
      suspensionReason: null,
    };
    return this.bookingService.findAllDebounce(user, query);
  }

  @Get('technician-jobs')
  @Roles(Role.TECHNICIAN)
  @PaginationDecorator([
    { name: 'status', enum: BookingStatus, required: false, description: 'Search or filter query' },
  ])
  async findAllJobs(@Req() req: ICustomRequest, @Query() query: BookingPaginationDto) {
    return this.bookingService.findAvailableJobs(req.user, query);
  }

  @Get('technician-jobs-debounce')
  @Roles(Role.TECHNICIAN)
  @PaginationDecorator([
    { name: 'status', enum: BookingStatus, required: false, description: 'Search or filter query' },
    {
      name: 'search',
      type: String,
      required: false,
      description: 'Search from Machine Type, Urgency, Service Category, Notes',
    },
  ])
  async findAllJobsDebounce(
    @Req() req: ICustomRequest,
    @Query() query: BookingPaginationDebounceDto,
  ) {
    return this.bookingService.findAvailableJobsDebounce(req.user, query);
  }

  @Get('requests')
  @Roles(Role.TECHNICIAN)
  async getAllRequestedBooking(@Req() req: ICustomRequest, @Query() query: PaginationDto) {
    return await this.bookingService.getAllRequestBookings(req.user, query);
  }

  @Get('requests-debounce')
  @Roles(Role.TECHNICIAN)
  @PaginationDecorator([
    {
      name: 'search',
      type: String,
      required: false,
      description: 'Search from Machine Type, Urgency, Service Category, Notes',
    },
  ])
  async getAllRequestedBookingDebounce(
    @Req() req: ICustomRequest,
    @Query() query: BookingPaginationDebounceDto,
  ) {
    return await this.bookingService.getAllRequestBookingsDebounce(req.user, query);
  }

  @Get('offers')
  @Roles(Role.TECHNICIAN)
  async getAllOffers(@Req() req: ICustomRequest, @Query() query: PaginationDto) {
    return await this.offerService.getAllUserOffers(req.user, query);
  }

  @Get(':id')
  @Roles(Role.TECHNICIAN, Role.CUSTOMER)
  @ApiOkResponse({ type: BookingEntity })
  async findOne(@Param('id') id: string, @Req() req: ICustomRequest) {
    return this.bookingService.findOne(id, req.user);
  }

  @Patch(':id')
  @ApiBody({ type: UpdateBookingDto })
  @Roles(Role.CUSTOMER, Role.TECHNICIAN)
  @ApiCreatedResponse({ type: BookingEntity })
  async update(
    @Body() updateBookingDto: UpdateBookingDto,
    @Param('id') id: string,
    @Req() req: ICustomRequest,
  ) {
    return this.bookingService.update(id, updateBookingDto, req.user.id);
  }

  @Delete(':id')
  @Roles(Role.CUSTOMER)
  @ApiOkResponse({ type: BookingEntity })
  async remove(@Param('id') id: string) {
    return this.bookingService.remove(id);
  }

  @Post('offer')
  @Roles(Role.TECHNICIAN)
  async makeOffer(@Body() makeOfferDto: MakeOfferDto, @Req() req: ICustomRequest) {
    return this.bookingService.createOffer(makeOfferDto, req.user);
  }

  @Get('offer/:offerId')
  @Roles(Role.TECHNICIAN, Role.CUSTOMER)
  async getOfferById(@Param('offerId') id: string) {
    return this.offerService.getOfferById(id);
  }

  @Patch('offer/:offerId')
  @Roles(Role.TECHNICIAN)
  async updateBookingOffer(
    @Param('offerId') id: string,
    @Body() updateOfferDto: UpdateOfferDto,
    @Req() req: ICustomRequest,
  ) {
    return this.bookingService.updateOffer(id, updateOfferDto, req.user);
  }

  // Get offers against booking for customer if status of booking is either created or cancelled
  @Get('booking-offer/:id')
  @Roles(Role.CUSTOMER)
  async offersByBookingId(@Param('id') id: string, @Req() req: ICustomRequest) {
    return this.bookingService.getBookingOffers(id, req.user);
  }

  @Post('offer-action')
  @Roles(Role.CUSTOMER)
  async offerAction(@Body() offerActionDto: OfferActionDto, @Req() req: ICustomRequest) {
    return await this.bookingService.offerAction(offerActionDto, req.user);
  }

  @Delete(':offerId')
  @Roles(Role.TECHNICIAN)
  async deleteOffer(@Param('offerId') id: string, @Req() req: ICustomRequest) {
    return this.offerService.deleteOffer(id, req.user);
  }
}
