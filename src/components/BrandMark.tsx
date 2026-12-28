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
  return (
    <div className={cn("inline-flex shrink-0 items-center justify-center rounded-xl border border-border bg-surface p-1.5", sizeClasses[size], className)} aria-label="ConvoSphere">
      <img
        src="/logo.svg"
        alt="ConvoSphere logo"
        width={96}
        height={96}
        decoding="async"
        className={cn("h-full w-full object-contain", imageClassName)}
       loading="lazy"/>
    </div>
  );
}
