import { cn } from "../utils/cn";

export default function LogoSpinner({
  className,
  label = "Loading ConvoSphere",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <span role="status" aria-label={label} className={cn("logo-spinner inline-flex", className)}>
      <span aria-hidden="true" className="logo-spinner-tile">
        <img src="/logo.svg" alt="" className="logo-spinner-mark" />
      </span>
      <span className="sr-only">{label}</span>
    </span>
  );
}
