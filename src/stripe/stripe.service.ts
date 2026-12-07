import { HttpException, HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { Booking, BookingStatus, Role, User } from '@prisma/client';
import { MAX_ALLOWED_AMOUNT, MIN_ALLOWED_AMOUNT } from 'src/constants/config';
import { APP_ERRORS } from 'src/constants/errors/app';
import { BOOKING_ERRORS } from 'src/constants/errors/Booking';
import { INVOICE_ERROR } from 'src/constants/errors/invoices';
import { STRIPE_ERROR } from 'src/constants/errors/stripe';
import { INVOICE_SUCCESS } from 'src/constants/success/invoices';
import { STRIPE_SUCCESS } from 'src/constants/success/stripe';
import { DatabaseService } from 'src/database/database.service';
import { UserDetail } from 'src/users/entity/user.entity';
import { UsersService } from 'src/users/users.service';
import { SerializeHttpResponse } from 'src/utils/serializer';
import Stripe from 'stripe';

import { AlternateTaxInformationDto } from './dto/alternate-tax-information.dto';
import { InvoiceDto } from './dto/invoice.dto';
import { TaxInformationDto } from './dto/tax-information.dto';

@Injectable()
export class StripeService {
  private stripe: Stripe;
  private readonly logger = new Logger(StripeService.name);

  constructor(
    @Inject('STRIPE_API_KEY') private readonly apiKey: string,
    private readonly db: DatabaseService,
    private readonly userService: UsersService,
  ) {
    this.stripe = new Stripe(apiKey, {
      apiVersion: '2025-07-30.basil',
    });
    this.logger.log('StripeService initialized with API version 2025-02-24.acacia');
  }

  public getStrip() {
    return this.stripe;
  }

  async getConnectedAccount(user: User) {
    const account = await this.db.connectedAccount.findFirst({
      where: {
        userId: user?.id,
      },
    });
    if (!account)
      return SerializeHttpResponse(null, HttpStatus.NOT_FOUND, STRIPE_ERROR.GET_CONNECTED_ACCOUNT);
    return SerializeHttpResponse(account, HttpStatus.OK, STRIPE_SUCCESS.GET_CONNECTED_ACCOUNT);
  }

  async createConnectedAccount(user: User) {
    // const email = 'taimoor+testing-ed-stripe@geeksofkolachi.com';
    try {
      const existingAccount = await this.db.connectedAccount.findFirst({
        where: {
          OR: [{ userId: user?.id }, { email: user?.email }],
          // email,
        },
      });

      if (existingAccount) {
        return SerializeHttpResponse(
          { connectedAccount: existingAccount },
          HttpStatus.OK,
          STRIPE_SUCCESS.GET_CONNECTED_ACCOUNT,
        );
      }

      const account = await this.stripe.accounts.create({
        email: user.email,
        capabilities: {
          card_payments: { requested: true },
          transfers: { requested: true },
        },
        controller: {
          fees: { payer: 'application' },
          losses: { payments: 'application' },
          stripe_dashboard: { type: 'express' },
        },
      });

      const connectedAccount = await this.db.connectedAccount.create({
        data: {
          user: { connect: { id: user.id } },
          connectedAccountId: account.id,
          email: user.email,
          onBoardingComplete: false,
        },
      });

      return SerializeHttpResponse({ connectedAccount }, HttpStatus.OK, STRIPE_SUCCESS.CONNECTED);
    } catch (error) {
      this.logger.error(error.message);
      return SerializeHttpResponse(null, HttpStatus.INTERNAL_SERVER_ERROR, STRIPE_ERROR.CONNECTED);
    }
  }

  async createExpressLink(account: string) {
    return this.stripe.accounts.createLoginLink(account);
  }

  async createAccountLink(account: string, returnUrl: string, refreshUrl: string) {
    try {
      const accountLink = await this.stripe.accountLinks.create({
        account: account,
        return_url: returnUrl,
        refresh_url: refreshUrl,
        type: 'account_onboarding',
      });

      return SerializeHttpResponse(accountLink, HttpStatus.OK, STRIPE_SUCCESS.ACCOUNT_LINK);
    } catch (error) {
      this.logger.error(error);
      return SerializeHttpResponse(
        null,
        HttpStatus.INTERNAL_SERVER_ERROR,
        STRIPE_ERROR.ACCOUNT_LINK,
      );
    }
  }

  async createPaymentIntent(amount: number, currency: string, technicianAccount: string) {
    try {
      // charge 16% total on the amount 8% from customer 8% from technician
      const adjustedAmount = amount * 1.08; // 8% increment (application free on customer)

      const paymentIntent = await this.stripe.paymentIntents.create({
        amount: adjustedAmount,
        application_fee_amount: amount * 0.16, // 16 percent from the actual amount
        currency: currency,
        payment_method_types: ['card'],
        transfer_data: {
          destination: technicianAccount,
        },
      });
      this.logger.log(`Payment Intent ${paymentIntent.id} created successfully `);
      return SerializeHttpResponse(paymentIntent, HttpStatus.OK, STRIPE_SUCCESS.PAYMENT_INTENT);
    } catch (error) {
      this.logger.error(error.message);
      return SerializeHttpResponse(
        null,
        HttpStatus.INTERNAL_SERVER_ERROR,
        STRIPE_ERROR.PAYMENT_INTENT,
      );
    }
  }

  async getCustomerPaymentMethods(stripeCustomerId: string): Promise<Stripe.PaymentMethod[]> {
    try {
      const paymentMethods = await this.stripe.paymentMethods.list({
        customer: stripeCustomerId,
        type: 'card', // Specify the type of payment method you want to retrieve
      });
      return paymentMethods.data;
    } catch (error) {
      this.logger.error(
        `Error fetching payment methods for customer ${stripeCustomerId}: ${error.message}`,
      );
      throw new HttpException(
        { message: STRIPE_ERROR.FETCH_PAYMENT_METHODS || 'Error fetching payment methods' },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async deleteCustomerPaymentMethod(paymentMethodId: string): Promise<Stripe.PaymentMethod> {
    try {
      const paymentMethod = await this.stripe.paymentMethods.detach(paymentMethodId);

      return paymentMethod;
    } catch (error) {
      if (error.code === 'resource_missing') {
        throw new HttpException(error.message, HttpStatus.NOT_FOUND);
      }
      this.logger.error(`Error deleting payment method ${paymentMethodId}: ${error.message}`);
      throw new HttpException('Unable to delete payment method', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }
  async createSetupIntent(user: UserDetail): Promise<Stripe.SetupIntent> {
    const { stripeCustomer } = await this.getCustomer(user.customer.id);

    return this.stripe.setupIntents.create({
      customer: stripeCustomer.id,
      automatic_payment_methods: { enabled: true },
    });
  }

  async updateConnectedAccount(userId: string, connectedAccountId: string) {
    try {
      const account = await this.stripe.accounts.retrieve(connectedAccountId);
      const onBoardingComplete = account.charges_enabled && account.details_submitted;

      const connectedAccount = await this.db.connectedAccount.update({
        where: { userId },
        data: { onBoardingComplete },
      });
      return SerializeHttpResponse(
        { connectedAccount },
        HttpStatus.OK,
        STRIPE_SUCCESS.UPDATE_CONNECTED_ACCOUNT,
      );
    } catch (error) {
      this.logger.error(error.message);
      if (error.type === 'StripePermissionError') {
        return SerializeHttpResponse(null, HttpStatus.FORBIDDEN, STRIPE_ERROR.INVALID_ACCOUNT_ID);
      }
      return SerializeHttpResponse(
        null,
        HttpStatus.INTERNAL_SERVER_ERROR,
        STRIPE_ERROR.UPDATE_CONNECTED_ACCOUNT,
      );
    }
  }

  async createInvoice(invoiceDto: InvoiceDto, technician: User) {
    const { bookingId, dueDate, lineItems, taxExempted = false } = invoiceDto;
    try {
      const booking = await this.validateBooking(bookingId);

      const { customer, stripeCustomer } = await this.getCustomer(booking.customerId);
      const destinationAccount = await this.userService.getUserByEmail(technician.email);

      if (destinationAccount.ConnectedAccount === null) {
        return SerializeHttpResponse(
          null,
          HttpStatus.NOT_FOUND,
          APP_ERRORS.NOT_FOUND('connected account'),
        );
      }

      const PLATFORM_CHARGE_PERCENT = 0.16;
      const CHARGE_SPLIT = PLATFORM_CHARGE_PERCENT / 2;
      const destination = destinationAccount.ConnectedAccount.connectedAccountId;

      /**
       * Platform charges 8% on each side   --  platformCharges = 0.16 (16%)
       * Platform Fee 16% of actual amount  --  platformFee = actual_amount x platformCharges     (e.g 100 x 0.16 = 16$)
       * Fee on customer                    --  customerFee = actual_amount x (platformCharges/2) (e.g 100 x 0.08 = 8$)
       *
       * ======================== Example Invoice Breakdown ==========================
       *
       * INVOICE_ITEM_01 (actual amount)         |   100$
       * INVOICE_ITEM_02 (8% fee on customer)    |     8$
       * _______________________________________ | _______
       * TOTAL  (actual amount + platform fee )  |   108$
       *
       * =============================================================================
       *
       * Customer Pays 108$
       * Stripe deducts application_fee_amount from total (108$ - 16$ = 92$)
       * Platform receives 16$ (also pays stripe fee)
       * Technician receives remaining amount 92$
       */
      const total = lineItems.reduce((acc, item) => acc + item.amount, 0);
      this.validateMaxAmount(total);
      // Convert the total into cents
      const totalAmountCents = Math.round(total * 100);
      // Calculate the full platform fee in cents and its half (split fee) in cents
      const platformFeeCents = Math.round(totalAmountCents * PLATFORM_CHARGE_PERCENT);
      const halfPlatformFeeCents = Math.round(totalAmountCents * CHARGE_SPLIT);

      const invoice = await this.stripe.invoices.create({
        customer: stripeCustomer.id,
        on_behalf_of: destination,
        transfer_data: { destination },
        application_fee_amount: platformFeeCents,
        collection_method: 'send_invoice',
        due_date: Math.floor(new Date(dueDate).getTime() / 1000),

        automatic_tax: {
          enabled: !taxExempted,
          ...(!taxExempted && {
            liability: {
              type: 'account',
              account: destination,
            },
          }),
        },
        metadata: {
          bookingId,
          customerUserId: customer.id,
          technicianUserId: technician.id,
          lineItems: JSON.stringify(
            lineItems.map((item) => ({
              amount: item.amount * 100,
              description: item.description,
              ...(item.quantity && { qty: item.quantity }),
              ...(item.hours && { hours: item.hours }),
            })),
          ),
        },
        auto_advance: true,
      });

      const invoiceItems = [
        ...lineItems.map((item) => ({
          customer: stripeCustomer.id,
          amount: item.amount * 100, // amount in Cents
          currency: 'usd',
          description: item.description,
          invoice: invoice.id,
        })),
        {
          customer: stripeCustomer.id,
          amount: halfPlatformFeeCents, // half of the platform fee (amount * 0.08)
          currency: 'usd',
          description: 'Platform fee',
          invoice: invoice.id,
        },
      ];

      await Promise.all(invoiceItems.map((item) => this.stripe.invoiceItems.create(item)));

      return SerializeHttpResponse(
        {
          invoiceId: invoice.id,
          invoiceNumber: invoice.number,
          invoiceUrl: invoice.hosted_invoice_url,
        },
        HttpStatus.OK,
        STRIPE_SUCCESS.INVOICE,
      );
    } catch (error) {
      this.logger.error('Error creating invoice:', error);
      if (error instanceof HttpException) {
        return SerializeHttpResponse(null, error.getStatus(), error.message);
      }
      return SerializeHttpResponse(null, HttpStatus.INTERNAL_SERVER_ERROR, STRIPE_ERROR.INVOICE);
    }
  }

  validateMaxAmount(amount: number) {
    if (amount >= MAX_ALLOWED_AMOUNT) {
      throw new HttpException({ message: STRIPE_ERROR.MAX_AMOUNT }, HttpStatus.BAD_REQUEST); // 10 million
    }
    if (amount < MIN_ALLOWED_AMOUNT) {
      throw new HttpException({ message: STRIPE_ERROR.MIN_AMOUNT }, HttpStatus.BAD_REQUEST);
    }
  }

  async validateBooking(bookingId: string): Promise<Booking> {
    const booking = await this.db.booking.findUnique({ where: { id: bookingId } });

    if (!booking)
      throw new HttpException({ message: APP_ERRORS.NOT_FOUND('booking') }, HttpStatus.NOT_FOUND);

    switch (booking.status) {
      case BookingStatus.IN_PROGRESS:
        return booking;
      case BookingStatus.PENDING_PAYMENT:
        throw new HttpException({ message: BOOKING_ERRORS.PENDING_PAYMENT }, HttpStatus.FORBIDDEN);
      default:
        throw new HttpException(
          { message: BOOKING_ERRORS.INVALID_STATUS(booking.status) },
          HttpStatus.FORBIDDEN,
        );
    }
  }

  async getCustomer(
    customerId: string,
  ): Promise<{ customer: User; stripeCustomer: Stripe.Customer }> {
    let stripeCustomer: Stripe.Customer;

    const userInDB = (await this.userService.findOneByCondition({
      customer: { id: customerId },
    })) as UserDetail;

    if (!userInDB) {
      throw new HttpException({ message: APP_ERRORS.NOT_FOUND(`customer`) }, HttpStatus.NOT_FOUND);
    }

    if (userInDB.role !== Role.CUSTOMER) {
      throw new HttpException({ message: STRIPE_ERROR.INVALID_CUSTOMER }, HttpStatus.FORBIDDEN);
    }

    const exists = await this.stripe.customers.list({ email: userInDB.email });

    if (!exists?.data?.length) {
      stripeCustomer = await this.stripe.customers.create({
        email: userInDB.email,
        name: userInDB?.profile?.fullName || '',
      });
    } else {
      stripeCustomer = exists.data[0];
    }

    await this.db.user.update({
      where: { id: userInDB.id },
      data: { customer: { update: { data: { stripeCustomerId: stripeCustomer.id } } } },
    });
    return { customer: userInDB, stripeCustomer };
  }

  async getCustomers() {
    try {
      const customers = await this.stripe.customers.list();
      return SerializeHttpResponse(
        customers.data,
        HttpStatus.OK,
        'Stripe Accounts retrieved successfully',
      );
    } catch (error) {
      this.logger.error(error.stack);
      return SerializeHttpResponse(
        null,
        HttpStatus.INTERNAL_SERVER_ERROR,
        'Unable to fetch customers from Stripe',
      );
    }
  }

  async storeCustomerPaymentMethod(customerId: string, paymentMethodId: string) {
    try {
      const result = await this.getCustomer(customerId);
      const stripeCustomer = result.stripeCustomer;
      // Attach the payment method to the Stripe customer
      const paymentMethod = await this.stripe.paymentMethods.attach(paymentMethodId, {
        customer: stripeCustomer.id,
      });

      // set the default payment method for invoices, etc.
      await this.stripe.customers.update(stripeCustomer.id, {
        invoice_settings: { default_payment_method: paymentMethod.id },
      });

      return SerializeHttpResponse(
        paymentMethod,
        HttpStatus.OK,
        STRIPE_SUCCESS.PAYMENT_METHOD || 'Payment method stored successfully',
      );
    } catch (error) {
      this.logger.error(
        `Error storing payment method for customer ${customerId}: ${error.message}`,
      );
      return SerializeHttpResponse(
        null,
        HttpStatus.INTERNAL_SERVER_ERROR,
        STRIPE_ERROR.PAYMENT_METHOD || 'Error storing payment method',
      );
    }
  }

  async updateCustomerTaxInfo(user: UserDetail, taxInfo: TaxInformationDto) {
    const { stripeCustomer } = await this.getCustomer(user.customer.id);
    const TAX_COUNTRY = 'US';
    // 1. Update basic details (business name, address)
    const updatedCustomer = await this.stripe.customers.update(stripeCustomer.id, {
      address: {
        line1: taxInfo.address.streetAddress,
        line2: taxInfo.address.apartmentSuite || undefined,
        city: taxInfo.address.city,
        state: taxInfo.address.state,
        postal_code: taxInfo.address.zipCode,
        country: TAX_COUNTRY,
      },
      // mark a customer as exempt in Stripe (completely or partially):
      tax_exempt: taxInfo.isExempt ? 'exempt' : 'none',
      metadata: {
        businessName: taxInfo.businessName,
      },
    });

    // 2. Attach or update the tax ID
    //    this creates a new tax ID record each time:
    // 2.1 Get the customer's tax ID
    const taxIds = await this.stripe.customers.listTaxIds(stripeCustomer.id);
    let taxId = taxIds.data[0] || null;
    if (!taxId && taxInfo.taxId && taxInfo.taxIdType) {
      taxId = await this.stripe.customers.createTaxId(stripeCustomer.id, {
        type: taxInfo.taxIdType,
        value: taxInfo.taxId,
      });
    }

    /**
     * TODO
     * 3.Store business name or tax ID in your own DB if needed
     */
    const payload = {
      businessName: updatedCustomer.metadata.businessName,
      isExempt: updatedCustomer.tax_exempt === 'exempt',
      taxIdType: taxId.type,
      taxId: taxId.value,
      address: {
        country: updatedCustomer.address.country,
        city: updatedCustomer.address.city,
        streetAddress: updatedCustomer.address.line1,
        apartmentSuite: updatedCustomer.address?.line2 || '',
        state: updatedCustomer.address.state,
        zipCode: updatedCustomer.address.postal_code,
      },
    };
    await this.db.taxInformation.upsert({
      update: payload,
      create: {
        user: { connect: { id: user.id } },
        ...payload,
      },
      where: { userId: user.id },
    });

    return { updatedCustomer, taxId };
  }

  async getCustomerTaxInformation(userId: string) {
    return this.db.taxInformation.findUnique({ where: { userId } });
  }

  async updateCustomerAlternateTaxInfo(user: UserDetail, taxInfo: AlternateTaxInformationDto) {
    const { stripeCustomer } = await this.getCustomer(user.customer.id);
    const TAX_COUNTRY = 'US';
    // const { taxId, taxIdType } = taxInfo;
    // this.logger.log('taxId', taxId);
    // this.logger.log('taxIdType', taxIdType);

    // Update basic details (business name, address) without tax ID
    const updatedCustomer = await this.stripe.customers.update(stripeCustomer.id, {
      address: {
        line1: taxInfo.address.streetAddress,
        line2: taxInfo.address.apartmentSuite || undefined,
        city: taxInfo.address.city,
        state: taxInfo.address.state,
        postal_code: taxInfo.address.zipCode,
        country: TAX_COUNTRY,
      },
      // mark a customer as exempt in Stripe (completely or partially):
      tax_exempt: taxInfo.isExempt ? 'exempt' : 'none',
      metadata: {
        businessName: taxInfo.businessName,
      },
    });

    // 2. Attach or update the tax ID
    //    this creates a new tax ID record each time:
    // 2.1 Get the customer's tax ID
    const taxIds = await this.stripe.customers.listTaxIds(stripeCustomer.id);
    let taxId = taxIds.data[0] || null;
    if (!taxId && taxInfo.taxId && taxInfo.taxIdType) {
      taxId = await this.stripe.customers.createTaxId(stripeCustomer.id, {
        type: taxInfo.taxIdType,
        value: taxInfo.taxId,
      });
    }
    this.logger.log('taxId', taxId);

    // Store in database without tax ID information
    const payload = {
      businessName: updatedCustomer.metadata.businessName,
      isExempt: updatedCustomer.tax_exempt === 'exempt',
      taxIdType: taxId?.type || null,
      taxId: taxId?.value || null,
      address: {
        country: updatedCustomer.address.country,
        city: updatedCustomer.address.city,
        streetAddress: updatedCustomer.address.line1,
        apartmentSuite: updatedCustomer.address?.line2 || '',
        state: updatedCustomer.address.state,
        zipCode: updatedCustomer.address.postal_code,
      },
    };
    await this.db.taxInformation.upsert({
      update: payload,
      create: {
        user: { connect: { id: user.id } },
        ...payload,
      },
      where: { userId: user.id },
    });

    return { updatedCustomer };
  }

  // download invoice pdf service
  async downloadInvoice(invoiceId: string) {
    const invoice = await this.stripe.invoices.retrieve(invoiceId);

    if (!invoice) {
      return SerializeHttpResponse(null, HttpStatus.NOT_FOUND, INVOICE_ERROR.NOT_FOUND);
    }

    if (invoice.status === 'draft') {
      return SerializeHttpResponse(null, HttpStatus.BAD_REQUEST, INVOICE_ERROR.INVOICE_DRAFT);
    }

    return SerializeHttpResponse(
      { pdfUrl: invoice.invoice_pdf },
      HttpStatus.OK,
      INVOICE_SUCCESS.INVOICE_PDF,
    );
  }

  // resend invoice service
  async resendInvoice(invoiceId: string) {
    const invoice = await this.stripe.invoices.retrieve(invoiceId);

    if (!invoice) {
      throw new HttpException({ message: INVOICE_ERROR.NOT_FOUND }, HttpStatus.NOT_FOUND);
    }

    if (invoice.status === 'draft') {
      throw new HttpException({ message: INVOICE_ERROR.INVOICE_DRAFT }, HttpStatus.BAD_REQUEST);
    }

    try {
      await this.stripe.invoices.sendInvoice(invoiceId);
      return { invoiceId: invoice.id, invoiceNumber: invoice.number };
    } catch (error) {
      this.logger.error('Error resending invoice:', error);
      throw new HttpException(
        { message: INVOICE_ERROR.RESEND_FAILED },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getAccounts() {
    const accounts = await this.stripe.accounts.list({});
    return SerializeHttpResponse(accounts, HttpStatus.OK, 'Stripe Accounts retrieved successfully');
  }

  async getAccountSelf(user: UserDetail) {
    const accounts = await this.stripe.accounts.retrieve(user.ConnectedAccount.connectedAccountId);
    return SerializeHttpResponse(accounts, HttpStatus.OK, 'Stripe Accounts retrieved successfully');
  }
}
