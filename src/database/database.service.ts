import { Injectable } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { randomBytes } from 'crypto';
import { withNestedOperations } from 'prisma-extension-nested-operations';
import { PrismaModelName } from 'src/types/prisma.types';

const MODELS_WITH_READABLE_ID: PrismaModelName[] = ['User', 'Customer', 'Technician', 'Booking'];
const MODEL_PREFIXES: Partial<Record<PrismaModelName, string>> = {
  Customer: 'CST',
  Technician: 'TCH',
  Booking: 'BKG',
  User: 'USR',
  BookingInvoice: 'INV',
  Offer: 'OFR',
  RejectedBooking: 'RJB',
  Notification: 'NTN',
  Review: 'RVW',
  Chat: 'CHT',
  Message: 'MSG',
  Attachment: 'ATT',
};

const omitConfig = {
  user: {
    password: true,
  },
} as const;

function generateAlphanumericId(length: number): string {
  const bytes = randomBytes(Math.ceil(length / 2));
  return bytes.toString('hex').slice(0, length).toUpperCase();
}

function extendPrismaClient() {
  const prisma = new PrismaClient({
    omit: omitConfig,
  });

  async function generateUniqueReadableId(
    model: PrismaModelName,
    tx: Prisma.TransactionClient,
  ): Promise<string> {
    const prefix = MODEL_PREFIXES[model];
    let isUnique = false;
    let readableId = '';

    while (!isUnique) {
      const randomId = generateAlphanumericId(8); // Generate 8 character random string
      readableId = `${prefix}_${randomId}`;

      // Check if ID already exists
      const existing = await tx[model.toLowerCase()].findFirst({
        where: { readableId },
      });

      if (!existing) {
        isUnique = true;
      }
    }

    return readableId;
  }

  return prisma.$extends({
    client: {
      async onModuleInit() {
        await Prisma.getExtensionContext(this).$connect();
      },
    },
    query: {
      $allModels: {
        $allOperations: withNestedOperations({
          async $rootOperation({ model, operation, args, query }) {
            if (operation === 'create' && MODELS_WITH_READABLE_ID.includes(model)) {
              return prisma.$transaction(async (tx) => {
                const readableId = await generateUniqueReadableId(model, tx);
                args.data['readableId'] = readableId;
                return query(args);
              });
            }
            return query(args);
          },
          async $allNestedOperations({ model, operation, args, query }) {
            if (operation === 'create' && MODELS_WITH_READABLE_ID.includes(model)) {
              return prisma.$transaction(async (tx) => {
                const readableId = await generateUniqueReadableId(model, tx);
                args['readableId'] = readableId;
                return query(args);
              });
            }
            return query(args);
          },
        }),
      },
    },
  });
}

const ExtendedPrismaClient = class {
  constructor() {
    return extendPrismaClient();
  }
} as new () => ReturnType<typeof extendPrismaClient>;

export type ExtendedPrismaClient = ReturnType<typeof extendPrismaClient>;

@Injectable()
export class DatabaseService extends ExtendedPrismaClient {}
