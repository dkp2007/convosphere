import type { MessageRecord } from "../../lib/appTypes";
import { cn } from "../../utils/cn";
import { getDisplayName } from "../../utils/users";

type MessageHeaderProps = {
  message: MessageRecord;
  own: boolean;
  mutedTextColor: string;
  isLightTheme: boolean;
};

export default function MessageHeader({ message, own, mutedTextColor, isLightTheme }: MessageHeaderProps) {
  if (!((!own && message.sender) || message.forwardedFromMessageId)) {
    return null;
  }

  return (
    <div className="mb-1 flex min-h-[20px] items-start justify-between gap-3 pr-8">
      <div className="min-w-0">
        {!own && message.sender ? (
          <div className={cn("truncate text-[13px] font-medium", "text-[var(--app-cyan)]")}>
            {getDisplayName(message.sender)}
          </div>
        ) : null}
        {message.forwardedFromMessageId ? (
          <div className={cn("text-[11px] uppercase tracking-[0.18em]", mutedTextColor)}>Forwarded</div>
        ) : null}
      </div>
    </div>
  );
}
