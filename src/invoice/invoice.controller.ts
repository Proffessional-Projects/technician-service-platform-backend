import {
  ClassSerializerInterceptor,
  Controller,
  Get,
  HttpException,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiInternalServerErrorResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { InvoiceStatus, Prisma, Role } from '@prisma/client';
import { Auth } from 'src/common/decorators/auth.decorator';
import { PaginationDecorator } from 'src/common/decorators/pagination.decorator';
import { Roles } from 'src/common/decorators/role.decorator';
import { ICustomRequest } from 'src/common/interfaces/custom-request';
import { APP_ERRORS } from 'src/constants/errors/app';
import { INVOICE_ERROR } from 'src/constants/errors/invoices';
import { INVOICE_SUCCESS } from 'src/constants/success/invoices';
import { StripeService } from 'src/stripe/stripe.service';
import { UsersService } from 'src/users/users.service';
import { serializeBookings, SerializeHttpResponse } from 'src/utils/serializer';

import { InvoicePaginationDto } from './dto/invoice-pagination.dto';
import { InvoiceService } from './invoice.service';

@UseInterceptors(ClassSerializerInterceptor)
@Roles(Role.ADMIN)
@Auth()
@ApiCookieAuth()
@ApiForbiddenResponse({ description: 'UNAUTHORIZED_REQUEST' })
@ApiUnprocessableEntityResponse({ description: 'BAD_REQUEST' })
@ApiInternalServerErrorResponse({ description: APP_ERRORS.INTERNAL_SERVER_ERROR })
@Controller('invoice')
export class InvoiceController {
  constructor(
    private readonly invoiceService: InvoiceService,
    private readonly userService: UsersService,
    private readonly stripeService: StripeService,
  ) {}

  @Roles(Role.CUSTOMER, Role.TECHNICIAN)
  @PaginationDecorator([{ name: 'invoiceStatus', enum: InvoiceStatus, required: false }])
  @Get('all')
  async findAll(@Req() req: ICustomRequest, @Query() query: InvoicePaginationDto) {
    const { email } = req.user;
    const customerOrTechnician = await this.userService.getUserByEmail(email);

    const whereClause: Prisma.BookingInvoiceWhereInput = {
      ...(query.invoiceStatus ? { invoiceStatus: query.invoiceStatus } : {}),
    };

    if (req.user.role === Role.CUSTOMER) {
      whereClause.booking = { customerId: customerOrTechnician.customer.id };
    } else if (req.user.role === Role.TECHNICIAN) {
      whereClause.booking = { technicianId: customerOrTechnician.technician.id };
    }

    const { data: invoices, ...pagination } = await this.invoiceService.findAll(whereClause, query);

    invoices.forEach((invoice) => {
      invoice.booking = serializeBookings([invoice.booking])[0];
    });

    return SerializeHttpResponse(
      { invoices, ...pagination },
      HttpStatus.OK,
      INVOICE_SUCCESS.RETRIEVED_ALL,
    );
  }

  @Get(':id')
  @Roles(Role.CUSTOMER, Role.TECHNICIAN)
  async findOne(@Param('id') id: string) {
    const invoice = await this.invoiceService.findOne(id);
    const serializedBooking = serializeBookings([invoice.booking]);

    if (!invoice)
      return SerializeHttpResponse(null, HttpStatus.NOT_FOUND, APP_ERRORS.NOT_FOUND('invoice'));

    return SerializeHttpResponse(
      { ...invoice, booking: serializedBooking },
      HttpStatus.OK,
      INVOICE_SUCCESS.RETRIEVED,
    );
  }

  @Get('download/:id')
  @Roles(Role.CUSTOMER, Role.TECHNICIAN)
  async downloadInvoice(@Param('id') id: string) {
    return this.stripeService.downloadInvoice(id);
  }

  @Post('resend/:id')
  @Roles(Role.ADMIN, Role.TECHNICIAN)
  async resendInvoice(@Param('id') id: string) {
    try {
      const result = await this.stripeService.resendInvoice(id);
      return SerializeHttpResponse(result, HttpStatus.OK, INVOICE_SUCCESS.RESENT);
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(
        { message: INVOICE_ERROR.RESEND_FAILED },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
