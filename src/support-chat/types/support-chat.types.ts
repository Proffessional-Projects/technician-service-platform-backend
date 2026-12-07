import { Role, SupportStatus } from '@prisma/client';

export interface ISupportMessage {
  id: string;
  content: string;
  isRead: boolean;
  createdAt: Date;
  senderId: string;
  attachments?: Array<{
    name: string;
    url: string;
  }>;
  sender: {
    id: string;
    fullName: string;
    role: Role;
  };
}

export interface ISupportChat {
  id: string;
  adminId: string;
  userId: string;
  userType: Role;
  status: SupportStatus;
  subject: string;
  bookingId?: string;
  booking?: {
    id: string;
    // other booking fields you need
  };
  createdAt: Date;
  updatedAt: Date;
  messages: ISupportMessage[];
  isDeleted: boolean;
  unreadCount: number;
  participant: {
    id: string;
    fullName: string;
    profileImage?: string;
    role: Role;
  };
}

export interface ISupportChatCreateFormat {
  id: string;
  adminId: string;
  userId: string;
  userType: string;
  status: 'OPEN' | 'RESOLVED' | 'CLOSED';
  subject: string;
  bookingId?: string;
  createdAt: string;
  updatedAt: string;
  unreadCount: number;
  messages: Array<{
    id: string;
    content: string;
    createdAt: string;
    isRead: boolean;
    senderId: string;
    attachments?: Array<{
      name: string;
      url: string;
    }>;
    sender: {
      id: string;
      profile: {
        fullName: string;
        profileImage: string;
        role: string;
      };
    };
  }>;
  participant: {
    id: string;
    fullName: string;
    profileImage: string;
    role: string;
  };
}

export interface ISupportChatCreatedPayload {
  adminData: ISupportChatCreateFormat;
  userData: ISupportChatCreateFormat;
}

export interface ISupportChatStatus {
  id: string;
  status: SupportStatus;
}

export interface IChatDeleted {
  id: string;
}
