import { Prisma } from '@prisma/client';

export type UserWithProfile = Prisma.UserGetPayload<{
  include: {
    profile: true;
  };
}>;

export type TechnicianData = Prisma.UserGetPayload<{
  include: {
    technician: { include: { jobs: true; review: true } };
    profile: true;
  };
}>;

export type FormattedTechnician = {
  id: string;
  name: string | null;
  email: string;
  status: boolean;
  jobs: number;
  ratings: number;
};
