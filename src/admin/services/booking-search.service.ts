import { Injectable } from '@nestjs/common';
import { BookingStatus, Prisma } from '@prisma/client';
import { serializeBookings } from 'src/utils/serializer';

import { DatabaseService } from '../../database/database.service';
import { IWhereClause, SearchMode } from '../interfaces/search.interface';
import { BaseSearchService, IFilterMapping } from './base-search.service';

type BookingSearchResult = {
  id: string;
  readableId: string;
  status: BookingStatus;
  createdAt: Date;
  customerName: string;
  technicianName?: string;
  machineryType: string;
  repairIssue: string;
  location: {
    country: string;
    state: string;
    city: string;
  };
};

@Injectable()
export class BookingSearchService extends BaseSearchService<BookingSearchResult> {
  entity = 'bookings';
  searchableColumns = [
    { path: 'readableId', mode: 'contains' },
    { path: 'customer.user.profile.fullName', mode: 'contains' },
    { path: 'technician.user.profile.fullName', mode: 'contains' },
  ] as const satisfies Array<{ path: string; mode: SearchMode }>;

  filterMappings: Record<string, IFilterMapping> = {
    status: {
      path: 'status',
      type: 'enum',
    },
    customerName: {
      path: 'customer.user.profile.fullName',
      type: 'string',
      mode: 'contains',
    },
    technicianName: {
      path: 'technician.user.profile.fullName',
      type: 'string',
      mode: 'contains',
    },
    machineryType: {
      path: 'bookingDetails.machineryType',
      type: 'string',
      mode: 'equals',
    },
    country: {
      path: 'bookingDetails.country',
      type: 'string',
      mode: 'equals',
    },
    createdAfter: {
      path: 'createdAt',
      type: 'date',
    },
  };

  constructor(db: DatabaseService) {
    super(db);
  }

  protected async query(
    whereClause: IWhereClause,
    options: {
      skip?: number;
      take?: number;
      orderBy?: { [key: string]: Prisma.SortOrder };
    },
  ): Promise<BookingSearchResult[]> {
    const bookings = await this.db.booking.findMany({
      where: whereClause,
      ...options,
      select: {
        id: true,
        readableId: true,
        status: true,
        createdAt: true,
        bookingDetails: {
          select: {
            machineryType: true,
            repairIssue: true,
            address: true,
            country: true,
            state: true,
            city: true,
          },
        },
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
    });

    return serializeBookings(bookings);
  }

  protected async count(whereClause: IWhereClause): Promise<number> {
    return this.db.booking.count({
      where: whereClause,
    });
  }
}
