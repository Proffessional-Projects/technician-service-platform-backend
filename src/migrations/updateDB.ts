/* eslint-disable @typescript-eslint/no-require-imports */
/* eslint-disable unused-imports/no-unused-vars */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable no-console */
// import { PrismaClient } from '@prisma/client';
const { PrismaClient } = require('@prisma/client');
const { randomBytes } = require('crypto');

const prisma = new PrismaClient();

const MODEL_PREFIXES = {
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

// Convert PascalCase to camelCase for Prisma model names
function toPrismaModelName(modelName) {
  return modelName.charAt(0).toLowerCase() + modelName.slice(1);
}

async function updateWithAggregateRaw() {
  try {
    const result = await prisma.profile.aggregateRaw({
      pipeline: [
        {
          $set: {
            fullName: { $concat: ['$firstName', ' ', '$lastName'] },
          },
        },
        {
          $unset: {
            firstName: -1,
            lastName: -1,
          },
        },
        { $merge: { into: 'Profile' } },
      ],
    });

    // eslint-disable-next-line no-console
    console.log('Update result:', result);
  } catch (error) {
    console.error('Error updating full names:', error);
  } finally {
    await prisma.$disconnect();
  }
}

function generateAlphanumericId(length) {
  const bytes = randomBytes(Math.ceil(length / 2));
  return bytes.toString('hex').slice(0, length).toUpperCase();
}

async function generateUniqueReadableId(model, prefix) {
  let isUnique = false;
  let readableId = '';

  while (!isUnique) {
    const randomId = generateAlphanumericId(8);
    readableId = `${prefix}_${randomId}`;

    // Check if ID already exists
    const existing = await prisma[model].findFirst({
      where: { readableId },
    });

    if (!existing) {
      isUnique = true;
    }
  }

  return readableId;
}

async function updateWithReadableId() {
  try {
    const models = Object.keys(MODEL_PREFIXES);

    for (const model of models) {
      console.log(`Processing ${model}...`);

      const prismaModel = toPrismaModelName(model);

      // First check how many records need updating
      const recordsToUpdate = await prisma[prismaModel].findMany({
        where: {
          readableId: null,
        },
        orderBy: {
          createdAt: 'asc',
        },
      });

      if (recordsToUpdate.length === 0) {
        console.log(`No records need updating for ${model}`);
        continue;
      }

      console.log(`Found ${recordsToUpdate.length} records to update for ${model}`);
      const prefix = MODEL_PREFIXES[model];

      for (const record of recordsToUpdate) {
        const readableId = await generateUniqueReadableId(prismaModel, prefix);
        await prisma[prismaModel].update({
          where: { id: record.id },
          data: { readableId },
        });
        console.log(`Updated ${model} with ID: ${readableId}`);
      }
    }

    console.log('Successfully updated all readable IDs');
  } catch (error) {
    console.error('Error updating readable IDs:', error);
  } finally {
    await prisma.$disconnect();
  }
}

updateWithReadableId();
