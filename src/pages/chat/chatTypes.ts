import type { MessageRecord, UserProfile } from "../../lib/appTypes";

export type FriendRequestRecord = {
  id: string;
  status: "pending" | "accepted" | "rejected";
  createdAt: number;
  sender: UserProfile | null;
  receiver: UserProfile | null;
};

export type SearchUser = UserProfile & {
  isFriend: boolean;
};

export type YouTubeLibraryItem = {
  id: string;
  title: string;
  thumbnailUrl?: string;
  description?: string;
  kind: "video" | "playlist";
};

export type ChatMessageType = MessageRecord["messageType"];

export type SettingsView =
  | "main"
  | "profile"
  | "account"
  | "appearance"
  | "privacy"
  | "chats"
  | "notifications"
  | "storage"
  | "devices"
  | "connections"
  | "moderation"
  | "security"
  | "starred"
  | "help"
  | "friends";

export type ProfileDraft = {
  displayName: string;
  bio: string;
  avatarUrl: string;
  language: string;
  statusMessage: string;
  accentColor: string;
};
