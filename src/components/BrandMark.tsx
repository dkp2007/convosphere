import React, { useState } from "react";
import { cn } from "../utils/cn";

const sizeClasses = {
  sm: "h-10 w-10",
  md: "h-12 w-12",
  lg: "h-16 w-16",
  xl: "h-24 w-24",
} as const;

export default function BrandMark({
  size = "md",
  className,
  imageClassName,
}: {
  size?: keyof typeof sizeClasses;
  className?: string;
  imageClassName?: string;
}) {
  const [isLoaded, setIsLoaded] = useState(false);

  return (
    <div className={cn("inline-flex shrink-0 items-center justify-center", sizeClasses[size], className)} aria-label="ConvoSphere">
      <img
        src="/convosphere-logo-transparent.png"
        alt="ConvoSphere logo"
        width={96}
        height={96}
        decoding="async"
        onLoad={() => setIsLoaded(true)}
        className={cn("h-full w-full object-contain transition-opacity duration-300", isLoaded ? "opacity-100" : "opacity-0", imageClassName)}
      />
    </div>
  );
}
