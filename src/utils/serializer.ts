/* eslint-disable @typescript-eslint/no-explicit-any */
import { HttpException } from '@nestjs/common';
import { FormattedTechnician, TechnicianData } from 'src/types/users';

export interface ISerialized<T> {
  data: T;
  status: number;
  message: string;
}

export function SerializeHttpResponse<T>(data: T, status: number, message: string): ISerialized<T> {
  if (status >= 200 && status < 400) {
    // if data is object and has key data and it is array normalize it
    return {
      data: (typeof data === 'object' && 'data' in data ? data.data : data) as T,
      status,
      message,
    };
  }
  throw new HttpException(
    {
      status,
      data,
      message,
    },
    status,
  );
}

export function serializeBookings<T extends Array<any>>(bookings: T) {
  return bookings.map((booking) => {
    if (booking.technician) {
      booking.technician = {
        id: booking.technician.id,
        phoneNumber: booking.technician.user.phoneNumber,
        fullName: booking.technician.user.profile.fullName,
        profileImage: booking.technician.user.profile.profileImage,
        skillSet: booking.technician.skillSet,
        userId: booking.technician.user.id,
      } as unknown as any;
    }
    if (booking.customer) {
      booking.customer = {
        id: booking.customer.id,
        stripeCustomerId: booking?.customer?.stripeCustomerId || '',
        phoneNumber: booking?.customer?.user?.phoneNumber || '',
        fullName: booking?.customer?.user?.profile?.fullName || '',
        profileImage: booking?.customer?.user?.profile?.profileImage || '',
        userId: booking?.customer?.user?.id || '',
      } as unknown as any;
    }
    return booking;
  });
}

export const formatTechnicianData = (data: TechnicianData[]): FormattedTechnician[] => {
  return data.map((user) => ({
    id: user.id,
    role: user.role,
    readableId: user.readableId,
    name: user.profile?.fullName || null,
    profileImage: user.profile?.profileImage || null,
    email: user.email,
    status: user.technician?.verifiedByAdmin || false,
    jobs: user.technician?.jobs.length || 0,
    isSuspended: user.isSuspended || false,
    verifiedByAdmin: user.technician?.verifiedByAdmin,
    ratings:
      user.technician?.review.length > 0
        ? user.technician.review.reduce((sum, r) => sum + r.rating, 0) /
          user.technician.review.length
        : 0,
  }));
};
