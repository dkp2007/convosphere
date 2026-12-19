import { cn } from "../utils/cn";
import BrandMark from "./BrandMark";

export default function BrandWordmark({
  className,
  imageClassName,
  forceLight = false,
}: {
  className?: string;
  imageClassName?: string;
  forceLight?: boolean;
}) {
  const tone = forceLight ? "text-[#FFF6E8]" : "text-[var(--app-text)]";

  return (
    <div className={cn("inline-flex min-w-0 items-center gap-2.5", className)} aria-label="ConvoSphere">
      <BrandMark size="sm" className="h-9 w-9" imageClassName={imageClassName} />
      <span className={cn("relative inline-flex items-baseline font-serif text-[1.35rem] font-black leading-none tracking-[-0.055em]", tone)}>
        Convo<span className="relative inline-block">Sphere<span aria-hidden="true" className="absolute -right-1 -top-1 h-1.5 w-1.5 rounded-full bg-[var(--app-accent,#EA684B)]" /></span>
      </span>
    </div>
  );
}
