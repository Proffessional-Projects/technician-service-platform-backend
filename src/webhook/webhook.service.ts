import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  BookingStatus,
  InvoiceStatus,
  NotificationAction,
  NotificationType,
  Prisma,
} from '@prisma/client';
import { AwsSesService } from 'src/AWS/aws-ses.service';
import { ChatEvents } from 'src/chat/enums/chat.events';
import { Config } from 'src/constants/config';
import { DatabaseService } from 'src/database/database.service';
import { NotificationService } from 'src/notification/notification.service';
import { StripeService } from 'src/stripe/stripe.service';
import { EMAIL_SUBJECT } from 'src/types/email';
import { generateInvoicePaymentReminder, InvoiceEmailPayload } from 'src/utils/email-template';
import Stripe from 'stripe';

@Injectable()
export class WebhookService {
  private readonly logger = new Logger(WebhookService.name);

  constructor(
    private readonly databaseService: DatabaseService,
    private readonly stripeService: StripeService,
    private readonly configService: ConfigService,
    private readonly notificationService: NotificationService,
    private readonly awsSesService: AwsSesService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async webhook(signature: string, payload: Buffer<ArrayBufferLike>) {
    const event = this.constructStripeEvent(payload, signature);
    const invoice = event.data.object as Stripe.Invoice;

    switch (event.type) {
      case 'invoice.created':
        await this.handleInvoiceCreated(invoice);
        break;
      case 'invoice.sent':
        await this.handleInvoiceSent(invoice);
        break;
      case 'invoice.paid':
        await this.handleInvoicePaid(invoice);
        break;
      case 'invoice.payment_failed':
        await this.handlePaymentFailed(invoice);
        break;
      case 'invoice.will_be_due':
        await this.handleInvoiceWillBeDue(invoice);
        break;
      case 'invoice.deleted':
        await this.handleInvoiceDeleted(invoice);
        break;
      default:
        this.logger.log(`Unhandled event type: ${event.type}`);
    }
    return 'Webhook received successfully';
  }

  private constructStripeEvent(payload: Buffer<ArrayBufferLike>, signature: string) {
    return this.stripeService
      .getStrip()
      .webhooks.constructEvent(
        payload,
        signature,
        this.configService.get<string>(Config.STRIPE_WEBHOOK_SECRET),
      );
  }

  private async handleInvoiceCreated(invoice: Stripe.Invoice) {
    try {
      const invoicePayload = this.createInvoicePayload(invoice, InvoiceStatus.PENDING);

      if (!invoicePayload) return;

      await this.updateBookingStatus(
        invoice.metadata.bookingId,
        BookingStatus.IN_PROGRESS,
        invoicePayload,
      );
      this.logger.log(`invoice.created success: ${invoice.id}`);
    } catch (error) {
      this.logger.error('invoice.created error:', error);
    }
  }

  private async handleInvoiceSent(invoice: Stripe.Invoice) {
    try {
      const invoicePayload = this.createInvoicePayload(invoice, InvoiceStatus.PENDING);
      await this.upsertBookingInvoice(
        invoice.metadata.bookingId,
        invoicePayload,
        BookingStatus.PENDING_PAYMENT,
      );
      await this.notifyUsers(invoice, {
        customer: {
          title: 'Invoice Received',
          body: `You have received an invoice for booking ${invoice.metadata.bookingId}`,
        },
        technician: {
          title: 'Invoice Sent',
          body: `Invoice ${invoice.number} for booking ${invoice.metadata.bookingId} has been sent`,
        },
      });
      this.logger.log(`invoice.sent success: ${invoice.id}`);
    } catch (error) {
      this.logger.error('invoice.sent error: ', error);
    }
  }

  private async handleInvoicePaid(invoice: Stripe.Invoice) {
    try {
      const invoicePayload = this.createInvoicePayload(invoice, InvoiceStatus.PAID);
      const booking = await this.upsertBookingInvoice(
        invoice.metadata.bookingId,
        invoicePayload,
        BookingStatus.COMPLETED,
      );
      const body = `Invoice ${invoice.number} for booking ${booking.id} has been paid`;
      await this.notifyUsers(invoice, {
        customer: { title: 'Invoice Paid', body },
        technician: { title: 'Invoice Paid', body },
      });
      this.logger.log(`invoice.paid success: ${invoice.id}`);
    } catch (error) {
      this.logger.error('invoice.paid error:', error);
    }
  }

  private async handlePaymentFailed(invoice: Stripe.Invoice) {
    try {
      const bookingId = invoice.metadata.bookingId;
      await this.databaseService.bookingInvoice.update({
        data: { invoiceStatus: InvoiceStatus.FAILED },
        where: { bookingId },
      });
      this.logger.log(`invoice.payment_failed success: ${invoice.id}`);

      const body = `Payment failed for booking ${bookingId} - Invoice no: ${invoice.number}`;
      await this.notifyUsers(invoice, {
        customer: { title: 'Payment Failed', body },
        technician: { title: 'Payment Failed', body },
      });
    } catch (error) {
      this.logger.error('invoice.payment_failed error:', error);
    }
  }

  private createInvoicePayload(
    invoice: Stripe.Invoice,
    status: InvoiceStatus,
  ): Prisma.BookingInvoiceCreateWithoutBookingInput {
    // total is less than application fee, don't create invoice
    if (invoice.total <= invoice.application_fee_amount) return null;
    return {
      dueDate: new Date(invoice.due_date * 1000),
      invoiceNumber: invoice.number ?? '',
      invoiceUrl: invoice.hosted_invoice_url ?? '',
      invoiceStatus: status,
      stripeInvoiceId: invoice.id,
      tax: invoice.tax || 0,
      applicationFee: invoice.application_fee_amount || 0,
      total: invoice.total || 0,
      currency: invoice.currency,
      lineItems: JSON.parse(invoice.metadata.lineItems),
    };
  }

  private async updateBookingStatus(
    bookingId: string,
    status: BookingStatus,
    invoicePayload: Prisma.BookingInvoiceCreateWithoutBookingInput,
  ) {
    await this.databaseService.booking.update({
      data: {
        status,
        bookingInvoice: { create: invoicePayload },
      },
      where: { id: bookingId },
    });
  }

  private async upsertBookingInvoice(
    bookingId: string,
    invoicePayload: Prisma.BookingInvoiceCreateWithoutBookingInput,
    status: BookingStatus,
  ) {
    const data = await this.databaseService.booking.update({
      data: {
        status,
        ...(status === BookingStatus.COMPLETED ? { chat: { update: { isDeleted: true } } } : {}),
        bookingInvoice: {
          upsert: {
            create: invoicePayload,
            update: invoicePayload,
            where: { bookingId },
          },
        },
      },
      where: { id: bookingId },
      include: { chat: { select: { id: true } } },
    });
    if (status === BookingStatus.COMPLETED) {
      this.eventEmitter.emit(ChatEvents.CHAT_DELETED, { id: data.chat.id });
    }
    return data;
  }

  private async handleInvoiceWillBeDue(invoice: Stripe.Invoice) {
    try {
      // send email to customer
      const emailPayload: InvoiceEmailPayload = {
        invoiceNumber: invoice.number,
        dueDate: new Date(invoice.due_date * 1000).toLocaleDateString(),
        amountDue: (invoice.total / 100).toFixed(2),
        customerName: invoice.customer_name,
        invoiceUrl: invoice.hosted_invoice_url,
      };
      const emailBody = generateInvoicePaymentReminder(emailPayload);

      await this.awsSesService.sendEmail(
        invoice.customer_email,
        EMAIL_SUBJECT.INVOICE_WILL_BE_DUE,
        emailBody,
        true,
      );
      this.logger.log(`invoice.will_be_due success: ${invoice.id}`);

      // send notification
      const body = `Invoice # ${emailPayload.invoiceNumber} will be due on ${emailPayload.dueDate} for booking ${invoice.metadata.bookingId}`;

      await this.notifyUsers(invoice, {
        customer: { title: EMAIL_SUBJECT.INVOICE_WILL_BE_DUE, body },
        technician: { title: EMAIL_SUBJECT.INVOICE_WILL_BE_DUE, body },
      });
    } catch (error) {
      this.logger.error('invoice.will_be_due error:', error);
    }
  }

  private async handleInvoiceDeleted(invoice: Stripe.Invoice) {
    try {
      const bookingId = invoice.metadata.bookingId;
      if (!bookingId) {
        this.logger.warn(`Invoice ${invoice.id} deleted but no bookingId found in metadata`);
        return;
      }

      // Delete the invoice from our database
      await this.databaseService.bookingInvoice.delete({
        where: { bookingId },
      });

      // Update the booking status back to IN_PROGRESS
      await this.databaseService.booking.update({
        where: { id: bookingId },
        data: { status: BookingStatus.IN_PROGRESS },
      });

      // Notify users about the invoice deletion
      const body = `Invoice ${invoice.number} for booking ${bookingId} has been deleted`;
      await this.notifyUsers(invoice, {
        customer: { title: 'Invoice Deleted', body },
        technician: { title: 'Invoice Deleted', body },
      });

      this.logger.log(`invoice.deleted success: ${invoice.id}`);
    } catch (error) {
      this.logger.error('invoice.deleted error:', error);
    }
  }

  private async notifyUsers(
    invoice: Stripe.Invoice,
    payload: {
      customer: { title: string; body: string };
      technician: { title: string; body: string };
    },
  ) {
    const { customer, technician } = payload;
    const notificationPayload = {
      type: NotificationType.PAYMENT,
      action: NotificationAction.PAYMENT,
      link: invoice.hosted_invoice_url,
    };

    await Promise.all([
      this.notificationService.createNotification({
        ...notificationPayload,
        title: customer.title,
        body: customer.body,
        notifyUserId: invoice.metadata.customerUserId,
      }),
      this.notificationService.createNotification({
        ...notificationPayload,
        title: technician.title,
        body: technician.body,
        notifyUserId: invoice.metadata.technicianUserId,
      }),
    ]);
  }
}
