import { Role } from '@prisma/client';

export interface IChatParticipant {
  id: string;
  fullName: string;
  profileImage?: string;
  role: Role;
}

export interface IChatMessage {
  id: string;
  content: string;
  isRead: boolean;
  createdAt: Date;
  attachments: Array<{
    name: string;
    url: string;
  }>;
  sender: {
    id: string;
    fullName: string;
    role: Role;
  };
}

export interface IChatEntity {
  id: string;
  bookingId?: string;
  customerUserId: string;
  technicianUserId: string;
  createdAt: Date;
  updatedAt: Date;
  isDeleted: boolean;
  participant: IChatParticipant;
  lastMessage: IChatMessage | null;
  messages: IChatMessage[];
  unreadCount: number;
  _count: {
    messages: number;
  };
}

export interface IChatCreatedPayload {
  customerId: string;
  technicianId: string;
  customerChatData: IChatEntity;
  technicianChatData: IChatEntity;
}
