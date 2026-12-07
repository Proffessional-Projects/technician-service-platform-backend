export enum SocketEvents {
  SEND_MESSAGE = 'sendMessage',
  RECEIVE_MESSAGE = 'receiveMessage',
  JOIN_CHAT = 'joinChat',
  JOINED_CONVERSATION = 'joinedConversation',
  LEAVE_CONVERSATION = 'leaveConversation',
  MESSAGE_NOTIFICATION = 'messageNotification',
  NEW_NOTIFICATION = 'newNotification',
  MESSAGE_READ = 'messageRead',
  NEW_CHAT = 'newChat',
  SUPPORT_MESSAGE_RECEIVED = 'supportMessageReceived',
  NEW_SUPPORT_CHAT = 'newSupportChat',
  SUPPORT_MESSAGE_READ = 'supportMessageRead',
  SUPPORT_CHAT_STATUS_UPDATED = 'supportChatStatusUpdated',
  CHAT_DELETED = 'chatDeleted',
  PROFILE_UPDATED = 'profileUpdated',
}

export interface IProfileUpdated {
  id: string;
  fullName: string;
  profileImage: string;
}
