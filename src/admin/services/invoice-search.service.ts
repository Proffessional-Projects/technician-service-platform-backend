import { Injectable } from '@nestjs/common';
import { InvoiceStatus, Prisma } from '@prisma/client';

import { DatabaseService } from '../../database/database.service';
import { SearchMode } from '../interfaces/search.interface';
import { BaseSearchService } from './base-search.service';
import { IFilterMapping } from './base-search.service';

export interface IInvoiceSearchResult {
  id: string;
  invoiceNumber: string;
  invoiceStatus: InvoiceStatus;
  createdAt: Date;
  dueDate: Date | null;
  total: number;
  currency: string;
  customerName: string;
  technicianName: string;
  bookingReadableId: string;
}

@Injectable()
export class InvoiceSearchService extends BaseSearchService<IInvoiceSearchResult> {
  entity = 'bookingInvoices';

  searchableColumns = [
    { path: 'invoiceNumber', mode: 'contains' as SearchMode },
  ] as const satisfies Array<{ path: string; mode: SearchMode }>;

  filterMappings: Record<string, IFilterMapping> = {
    invoiceNumber: {
      path: 'invoiceNumber',
      type: 'string',
      mode: 'startsWith',
    },
    status: {
      path: 'invoiceStatus',
      type: 'enum',
    },
    customerName: {
      path: 'booking.customer.user.profile.fullName',
      type: 'string',
      mode: 'contains',
    },
    technicianName: {
      path: 'booking.technician.user.profile.fullName',
      type: 'string',
      mode: 'contains',
    },
    bookingId: {
      path: 'booking.readableId',
      type: 'string',
      mode: 'equals',
    },
    minAmount: {
      path: 'total',
      type: 'number',
    },
    maxAmount: {
      path: 'total',
      type: 'number',
    },
    createdAfter: {
      path: 'createdAt',
      type: 'date',
    },
    createdBefore: {
      path: 'createdAt',
      type: 'date',
    },
    dueAfter: {
      path: 'dueDate',
      type: 'date',
    },
    dueBefore: {
      path: 'dueDate',
      type: 'date',
    },
  };

  constructor(protected readonly db: DatabaseService) {
    super(db);
  }

  protected async query(
    whereClause: Prisma.BookingInvoiceWhereInput,
    options: {
      skip?: number;
      take?: number;
      orderBy?: { [key: string]: Prisma.SortOrder };
    },
  ): Promise<IInvoiceSearchResult[]> {
    const invoices = await this.db.bookingInvoice.findMany({
      where: whereClause,
      select: {
        id: true,
        invoiceNumber: true,
        invoiceStatus: true,
        createdAt: true,
        dueDate: true,
        total: true,
        currency: true,
        booking: {
          select: {
            readableId: true,
            customer: {
              select: {
                user: {
                  select: {
                    profile: {
                      select: {
                        fullName: true,
                      },
                    },
                  },
                },
              },
            },
            technician: {
              select: {
                user: {
                  select: {
                    profile: {
                      select: {
                        fullName: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      skip: options.skip,
      take: options.take,
      orderBy: options.orderBy,
    });

    return invoices.map((invoice) => ({
      id: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      invoiceStatus: invoice.invoiceStatus,
      createdAt: invoice.createdAt,
      dueDate: invoice.dueDate,
      total: invoice.total,
      currency: invoice.currency,
      customerName: invoice.booking.customer.user.profile.fullName,
      technicianName: invoice.booking.technician?.user.profile.fullName ?? 'Not Assigned',
      bookingReadableId: invoice.booking.readableId ?? 'N/A',
    }));
  }

  protected async count(whereClause: Prisma.BookingInvoiceWhereInput): Promise<number> {
    return this.db.bookingInvoice.count({
      where: whereClause,
    });
  }
}
