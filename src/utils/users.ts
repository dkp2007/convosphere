import type { UserProfile } from "../lib/appTypes";

export function getDisplayName(user?: Partial<UserProfile> | null, fallback = "Unknown") {
  return user?.displayName?.trim() || user?.username?.trim() || fallback;
}
