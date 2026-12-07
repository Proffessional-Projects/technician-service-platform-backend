import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Logger,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiCookieAuth } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from 'src/common/decorators/role.decorator';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { ICustomRequest } from 'src/common/interfaces/custom-request';
import { APP_ERRORS } from 'src/constants/errors/app';
import { STRIPE_SUCCESS } from 'src/constants/success/stripe';
import { JwtAuthGuard } from 'src/JWT/guards/jwt-auth.guard';
import { SerializeHttpResponse } from 'src/utils/serializer';
import Stripe from 'stripe';

import { AlternateTaxInformationDto } from './dto/alternate-tax-information.dto';
import { InvoiceDto } from './dto/invoice.dto';
import { TaxInformationDto } from './dto/tax-information.dto';
import { UpdateAccountDto } from './dto/updateAccount.dto';
import { StripeService } from './stripe.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@ApiCookieAuth()
@Controller('stripe')
export class StripeController {
  constructor(private readonly stripeService: StripeService) {}

  @Post('create_setup_intent')
  @Roles(Role.CUSTOMER)
  async createSetupIntent(@Req() req: ICustomRequest) {
    const intent: Stripe.SetupIntent = await this.stripeService.createSetupIntent(req.user);

    return SerializeHttpResponse(
      { id: intent.id, clientSecret: intent.client_secret },
      HttpStatus.OK,
      STRIPE_SUCCESS.SETUP_INTENT,
    );
  }

  @Post('connected-account')
  @Roles(Role.TECHNICIAN)
  async createConnectedAccount(@Req() req: ICustomRequest) {
    return await this.stripeService.createConnectedAccount(req.user);
  }

  @Post('account-link')
  @Roles(Role.TECHNICIAN)
  @ApiBody({ schema: { example: { account: 'acct_1J2e3eD4f5g6h7i8' } } })
  async createAccountLink(@Body('account') account: string, @Req() req: ICustomRequest) {
    const successUrl = `${req.headers.origin}/settings/manage-payment-method?success=true`;
    const refreshUrl = `${req.headers.origin}/settings/manage-payment-method?refresh=true`;
    return await this.stripeService.createAccountLink(account, successUrl, refreshUrl);
  }

  @Post('app-account-link')
  @Roles(Role.TECHNICIAN)
  @ApiBody({ schema: { example: { account: 'acct_1J2e3eD4f5g6h7i8' } } })
  async createAppAccountLink(@Body('account') account: string, @Req() req: ICustomRequest) {
    const successUrl = `https://equipement-daddy.com/settings/manage-payment-method?success=true`;
    const refreshUrl = `https://equipement-daddy.com/settings/manage-payment-method?refresh=true`;
    return await this.stripeService.createAccountLink(account, successUrl, refreshUrl);
  }

  @Post('express-login-link')
  @Roles(Role.TECHNICIAN)
  @ApiBody({ schema: { example: { account: 'acct_1J2e3eD4f5g6h7i8' } } })
  async createExpressLink(@Body('account') account: string) {
    const loginLink = await this.stripeService.createExpressLink(account);
    return SerializeHttpResponse(loginLink, HttpStatus.OK, STRIPE_SUCCESS.EXPRESS_LINK);
  }

  @Post('generate-invoice')
  @Roles(Role.TECHNICIAN)
  async generateInvoice(@Body() invoiceDto: InvoiceDto, @Req() req: ICustomRequest) {
    return await this.stripeService.createInvoice(invoiceDto, req.user);
  }

  @Roles(Role.CUSTOMER)
  @Post('tax-info')
  async updateTaxInfo(@Req() req: ICustomRequest, @Body() taxInfo: TaxInformationDto) {
    const user = req.user;
    try {
      const customerTaxInfo = await this.stripeService.updateCustomerTaxInfo(user, taxInfo);
      return SerializeHttpResponse(customerTaxInfo, HttpStatus.OK, STRIPE_SUCCESS.TAX_INFO);
    } catch (error) {
      Logger.error('Error updating tax info', error);
      if (error.code === 'tax_id_invalid') {
        return SerializeHttpResponse(
          null,
          HttpStatus.BAD_REQUEST,
          `Error updating tax info : ${error.message}`,
        );
      }
      return SerializeHttpResponse(
        null,
        HttpStatus.INTERNAL_SERVER_ERROR,
        APP_ERRORS.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Roles(Role.CUSTOMER)
  @Post('alternate-tax-info')
  async updateAlternateTaxInfo(
    @Req() req: ICustomRequest,
    @Body() taxInfo: AlternateTaxInformationDto,
  ) {
    const user = req.user;
    try {
      const customerTaxInfo = await this.stripeService.updateCustomerAlternateTaxInfo(
        user,
        taxInfo,
      );
      return SerializeHttpResponse(customerTaxInfo, HttpStatus.OK, STRIPE_SUCCESS.TAX_INFO);
    } catch (error) {
      Logger.error('Error updating alternate tax info', error);
      return SerializeHttpResponse(
        null,
        error?.statusCode || HttpStatus.INTERNAL_SERVER_ERROR,
        error?.message || APP_ERRORS.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Roles(Role.CUSTOMER)
  @Get('tax-info')
  async getTaxInfo(@Req() req: ICustomRequest) {
    const user = req.user;
    const customerTaxInfo = await this.stripeService.getCustomerTaxInformation(user.id);
    return SerializeHttpResponse(customerTaxInfo || [], HttpStatus.OK, STRIPE_SUCCESS.TAX_INFO);
  }

  @Get('customer')
  @Roles(Role.CUSTOMER)
  async getCustomers(@Req() req: ICustomRequest) {
    const user = req.user;
    const customer = await this.stripeService.getCustomer(user.customer.id);
    return SerializeHttpResponse(customer, HttpStatus.OK, STRIPE_SUCCESS.CUSTOMER);
  }

  @Get('customer-payment-methods')
  @Roles(Role.CUSTOMER)
  async getCustomerPaymentMethods(@Req() req: ICustomRequest) {
    const user = req.user;

    if (!user.customer.stripeCustomerId) {
      return SerializeHttpResponse([], HttpStatus.OK, STRIPE_SUCCESS.PAYMENT_METHODS);
    }
    const paymentMethods = await this.stripeService.getCustomerPaymentMethods(
      user.customer.stripeCustomerId,
    );
    const paymentMethodsData = paymentMethods.map((paymentMethod) => ({
      id: paymentMethod.id,
      brand: paymentMethod.card?.brand,
      last4: paymentMethod.card?.last4,
      expMonth: paymentMethod.card?.exp_month,
      expYear: paymentMethod.card?.exp_year,
      isPreferred: paymentMethod.card?.networks?.preferred,
      country: paymentMethod.card?.country,
      cardholder: paymentMethod.billing_details?.name || '',
    }));
    return SerializeHttpResponse(paymentMethodsData, HttpStatus.OK, STRIPE_SUCCESS.PAYMENT_METHODS);
  }

  @Get('accounts/self')
  @Roles(Role.ADMIN, Role.CUSTOMER)
  async getAccountSelf(@Req() req: ICustomRequest) {
    return this.stripeService.getAccountSelf(req.user);
  }

  @Get('accounts')
  async getAccounts() {
    return this.stripeService.getAccounts();
  }

  @Patch('connected-account')
  @Roles(Role.TECHNICIAN)
  @ApiBody({ schema: { example: { connectedAccountId: 'acct_1J2e3eD4f5g6h7i8' } } })
  async updateConnectedAccount(
    @Body() updateAccountDto: UpdateAccountDto,
    @Req() req: ICustomRequest,
  ) {
    return this.stripeService.updateConnectedAccount(req?.user?.id, updateAccountDto.account);
  }

  @Delete('payment-methods/:paymentMethodId')
  async deleteCustomerPaymentMethod(@Param('paymentMethodId') paymentMethodId: string) {
    const paymentMethod = await this.stripeService.deleteCustomerPaymentMethod(paymentMethodId);
    return SerializeHttpResponse(
      { id: paymentMethod.id },
      HttpStatus.OK,
      STRIPE_SUCCESS.DELETE_PAYMENT_METHOD,
    );
  }
}
