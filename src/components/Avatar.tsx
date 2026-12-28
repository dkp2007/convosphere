import type { UserProfile } from "../lib/appTypes";
import { getDisplayName } from "../utils/users";
import { cn } from "../utils/cn";

export default function Avatar({
  user,
  fallback,
  size = "md",
  className = "",
}: {
  user?: Partial<UserProfile> | null;
  fallback: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const label = getDisplayName(user, fallback || "C");
  const seed = label.charCodeAt(0) % 3;
  const palette = [
    "bg-primary text-primary-foreground",
    "bg-accent text-accent-foreground",
    "bg-raised text-foreground",
  ][seed];
  const dimensions = size === "sm" ? "h-9 w-9" : size === "lg" ? "h-14 w-14" : "h-11 w-11";
  const initials = label
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  if (user?.avatarUrl) {
    return (
      <img
        data-avatar-root
        src={user.avatarUrl}
        alt={label}
        loading="lazy"
        decoding="async"
        className={cn(
          dimensions,
          "rounded-full border border-border bg-raised object-cover",
          className
        )}
      />
    );
  }

  return (
    <div
      data-avatar-root
      className={cn(
        "flex items-center justify-center rounded-full border border-border font-bold",
        dimensions,
        palette,
        className
      )}
    >
      {initials || "C"}
    </div>
  );
}
