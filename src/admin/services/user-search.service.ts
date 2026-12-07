import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TechnicianData } from 'src/types/users';
import { formatTechnicianData } from 'src/utils/serializer';

import { DatabaseService } from '../../database/database.service';
import { SearchMode, WhereClause } from '../interfaces/search.interface';
import { BaseSearchService, IFilterMapping } from './base-search.service';

type UserSearchResult = {
  id: string;
  readableId: string;
  email: string;
  jobs: number;
  name: string;
  status: boolean;
  role: string;
  ratings?: number;
};

@Injectable()
export class UserSearchService extends BaseSearchService<UserSearchResult> {
  entity = 'users';
  searchableColumns = [
    { path: 'email', mode: 'contains' },
    { path: 'phoneNumber', mode: 'contains' },
    { path: 'profile.fullName', mode: 'contains' },
  ] as const satisfies Array<{ path: string; mode: SearchMode }>;

  filterMappings: Record<string, IFilterMapping> = {
    role: {
      path: 'role',
      type: 'enum',
    },
    status: {
      path: 'status',
      type: 'enum',
    },
    isSuspended: {
      path: 'isSuspended',
      type: 'boolean',
    },
  };

  constructor(db: DatabaseService) {
    super(db);
  }

  protected async query(
    whereClause: WhereClause,
    options: {
      skip?: number;
      take?: number;
      orderBy?: { [key: string]: Prisma.SortOrder };
    },
  ): Promise<UserSearchResult[]> {
    const result = await this.db.user.findMany({
      where: whereClause,
      ...options,
      select: {
        id: true,
        readableId: true,
        email: true,
        isSuspended: true,
        suspendedAt: true,
        suspendedBy: true,
        suspensionReason: true,
        phoneNumber: true,
        createdAt: true,
        role: true,
        verified: true,
        customer: {
          select: {
            bookings: true,
          },
        },
        technician: {
          select: {
            verifiedByAdmin: true,
            jobs: true,
            review: true,
          },
        },
        profile: true,
      },
    });

    if (result.length === 0) return [];
    if (result[0].role === 'TECHNICIAN') {
      return formatTechnicianData(result as unknown as TechnicianData[]) as UserSearchResult[];
    }

    return result.map((user) => ({
      id: user.id,
      readableId: user.readableId,
      email: user.email,
      jobs: user.customer?.bookings.length || 0,
      name: user.profile.fullName,
      status: user.verified,
      role: user.role,
      ...(user.isSuspended && {
        isSuspended: user.isSuspended,
        suspendedAt: user.suspendedAt,
        suspensionReason: user.suspensionReason,
      }),
    }));
  }

  protected async count(whereClause: WhereClause): Promise<number> {
    return this.db.user.count({
      where: whereClause,
    });
  }
}
