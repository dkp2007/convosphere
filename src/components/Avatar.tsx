import React from "react";
import type { UserProfile } from "../lib/appTypes";
import { useThemeContext } from "../contexts/ThemeContext";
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
  const { theme } = useThemeContext();
  const isLightTheme = theme === "light";
  const label = getDisplayName(user, fallback || "C");
  const seed = label.charCodeAt(0) % 4;
  const palette = [
    "from-cyan-300 to-blue-400",
    "from-emerald-300 to-teal-400",
    "from-fuchsia-300 to-violet-400",
    "from-amber-300 to-orange-400",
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
        className={cn(
          dimensions,
          "rounded-full object-cover",
          isLightTheme
            ? "border border-app shadow-[0_10px_28px_rgba(6,182,212,0.14)]"
            : "border border-white/10 shadow-[0_10px_28px_rgba(0,0,0,0.28)]",
          className
        )}
      />
    );
  }

  return (
    <div
      data-avatar-root
      className={cn(
        "flex items-center justify-center rounded-full bg-gradient-to-br font-bold text-slate-950",
        dimensions,
        palette,
        isLightTheme
          ? "border border-app shadow-[0_10px_28px_rgba(6,182,212,0.12)]"
          : "border border-white/10 shadow-[0_10px_28px_rgba(0,0,0,0.24)]",
        className
      )}
    >
      {initials || "C"}
    </div>
  );
}
