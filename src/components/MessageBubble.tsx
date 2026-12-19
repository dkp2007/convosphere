import React, { useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import { motion } from "framer-motion";
import { Check, CheckCheck, Star } from "lucide-react";
import type { MediaRoomRecord, MessageRecord } from "../lib/appTypes";
import { useAuthContext } from "../contexts/AuthContext";
import { useThemeContext } from "../contexts/ThemeContext";
import { decryptMessageForUser, isEncryptedMessagePayload } from "../utils/crypto";
import { cn } from "../utils/cn";
import { getDisplayName } from "../utils/users";
import Avatar from "./Avatar";
import MessageActions from "./messageBubble/MessageActions";
import MessageBody from "./messageBubble/MessageBody";
import MessageHeader from "./messageBubble/MessageHeader";
import MessageReactions from "./messageBubble/MessageReactions";

function BubbleTail({ own }: { own: boolean; isLightTheme?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute top-0 h-[13px] w-2",
        own ? "-right-2 text-[var(--app-accent)]" : "-left-2 text-[var(--app-panel)]"
      )}
    >
      <svg viewBox="0 0 8 13" width="8" height="13" className="h-full w-full fill-current">
        {own ? (
          <path d="M5.188 1H0v11.142l4.634-4.887c1.393-1.468 2.05-3.328 1.95-5.242L5.188 1z" />
        ) : (
          <path d="M2.812 1H8v11.142L3.366 7.255c-1.393-1.468-2.05-3.328-1.95-5.242L2.812 1z" />
        )}
      </svg>
    </span>
  );
}

type MessageBubbleProps = {
  message: MessageRecord;
  own: boolean;
  translatedContent?: string;
  mediaRoom?: MediaRoomRecord | null;
  onEdit?: () => void;
  onForward: () => void;
  onOpenThread?: () => void;
  onReport?: () => void;
  onStar?: () => void;
  isStarred?: boolean;
  onReact: (emoji: string) => void;
  onReply: () => void;
  onSyncMedia?: (payload: {
    url: string;
    mediaType: "youtube";
    playbackState: "playing" | "paused";
  }) => void;
  onVote: (optionId: string) => void;
};

function MessageBubble({
  message,
  own,
  translatedContent,
  mediaRoom,
  onEdit,
  onForward,
  onOpenThread,
  onReport,
  onStar,
  isStarred = false,
  onReact,
  onReply,
  onSyncMedia,
  onVote,
}: MessageBubbleProps) {
  const { user, getEncryptionPrivateKey } = useAuthContext();
  const { theme } = useThemeContext();
  const swipeStartXRef = useRef<number | null>(null);
  const [displayContent, setDisplayContent] = useState(message.content);
  const [isHovered, setIsHovered] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<
    Array<{ id: string; emoji: string; xOffset: number; xDrift: number }>
  >([]);
  const timestampLabel = format(message.createdAt, "h:mm a");
  const isLightTheme = theme === "light";

  const bubbleColor = own
    ? "bg-[var(--app-accent)] border border-[rgba(255,255,255,0.16)] shadow-sm dark:shadow-[0_4px_16px_rgba(255,92,119,0.22)]"
    : "bg-[var(--app-panel)] border border-app shadow-sm";
  const bubbleTextColor = own ? "text-white" : "text-app";
  const mutedTextColor = own ? "text-white/80" : "text-app-muted";
  const tickColor = own
    ? message.status === "read"
      ? "text-cyan-200"
      : "text-white/70"
    : message.status === "read"
      ? "text-[var(--app-cyan)]"
      : "text-app-muted";
  const isLocalPending = ["queued", "sending", "failed", "conflict"].includes(message.status);
  const localStatusLabel =
    message.status === "queued"
      ? "Queued"
      : message.status === "sending"
        ? "Sending"
        : message.status === "failed"
          ? "Retrying"
          : message.status === "conflict"
            ? "Needs review"
            : null;
  const textCardClass = own
    ? "bg-white/10 text-white border border-white/15"
    : "bg-panel-soft text-app border border-app";

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    swipeStartXRef.current = event.clientX;
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (swipeStartXRef.current === null) return;
    const deltaX = event.clientX - swipeStartXRef.current;
    swipeStartXRef.current = null;
    if (deltaX > 72) {
      onReply();
    }
  };

  const triggerReactionAnimation = (emoji: string) => {
    const reaction = {
      id: `${emoji}-${crypto.randomUUID()}`,
      emoji,
      xOffset: own ? 18 : -18,
      xDrift: own ? -18 - Math.random() * 22 : 18 + Math.random() * 22,
    };
    setFloatingReactions((current) => [...current, reaction]);
    window.setTimeout(() => {
      setFloatingReactions((current) => current.filter((item) => item.id !== reaction.id));
    }, 900);
  };

  const handleReact = (emoji: string) => {
    triggerReactionAnimation(emoji);
    onReact(emoji);
  };

  useEffect(() => {
    let cancelled = false;

    const resolveContent = async () => {
      if (!user || !isEncryptedMessagePayload(message.content)) {
        if (!cancelled) {
          setDisplayContent(message.content);
        }
        return;
      }

      const privateKey = await getEncryptionPrivateKey();
      if (!privateKey) {
        if (!cancelled) {
          setDisplayContent("Encrypted message");
        }
        return;
      }

      const decrypted = await decryptMessageForUser({
        encryptedPayload: message.content,
        currentUserId: user.id,
        senderPublicKey: message.sender?.publicKey ?? user.publicKey,
        privateKey,
      });

      if (!cancelled) {
        setDisplayContent(decrypted);
      }
    };

    void resolveContent();

    return () => {
      cancelled = true;
    };
  }, [getEncryptionPrivateKey, message.content, message.sender?.publicKey, user]);

  const renderTimestamp = (className?: string) => (
    <span className={cn("inline-flex items-center gap-1 text-[11px] leading-none", className, mutedTextColor)}>
      <span>{timestampLabel}</span>
      {own && localStatusLabel ? (
        <span
          className={cn(
            "font-semibold",
            message.status === "conflict" || message.status === "failed"
              ? "text-rose-200"
              : mutedTextColor
          )}
        >
          {localStatusLabel}
        </span>
      ) : own ? (
        message.status === "read" ? (
          <CheckCheck className={cn("h-[14px] w-[14px]", tickColor)} />
        ) : message.status === "delivered" ? (
          <CheckCheck className={cn("h-[14px] w-[14px]", tickColor)} />
        ) : (
          <Check className={cn("h-[14px] w-[14px]", tickColor)} />
        )
      ) : null}
    </span>
  );

  return (
    <div
      className={cn("relative mb-1 flex w-full items-end gap-2", own ? "justify-end" : "justify-start")}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        setShowMenu(false);
      }}
    >
      {!own ? (
        <div className="mb-1 shrink-0 self-end">
          <Avatar user={message.sender} fallback={getDisplayName(message.sender, "U")} size="sm" />
        </div>
      ) : null}

      <motion.div
        drag="x"
        dragConstraints={{ left: 0, right: 88 }}
        dragElastic={0.12}
        onDragEnd={(_, info) => {
          if (info.offset.x > 72) {
            onReply();
          }
        }}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        className={cn("relative max-w-[85%] sm:max-w-[75%] md:max-w-[65%]", own ? "mr-2" : "ml-0")}
      >
        <div
          data-preserve-radius
          className={cn(
            "relative px-3 py-2 text-left shadow-sm",
            bubbleColor,
            bubbleTextColor,
            own ? "rounded-l-[1.15rem]" : "rounded-r-[1.15rem]"
          )}
        >
          <BubbleTail own={own} isLightTheme={isLightTheme} />

          {floatingReactions.map((reaction) => (
            <motion.div
              key={reaction.id}
              initial={{ y: 0, x: reaction.xOffset, opacity: 1, scale: 0.9 }}
              animate={{ y: -40, x: reaction.xDrift, opacity: 0, scale: 1.2 }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className={cn(
                "pointer-events-none absolute top-6 z-30 text-2xl drop-shadow-[0_12px_18px_rgba(0,0,0,0.35)]",
                own ? "right-6" : "left-6"
              )}
            >
              {reaction.emoji}
            </motion.div>
          ))}

          <MessageHeader message={message} own={own} mutedTextColor={mutedTextColor} isLightTheme={isLightTheme} />
          {isStarred ? (
            <div className={cn("mb-1 flex items-center gap-1 text-[10px] uppercase tracking-[0.16em]", mutedTextColor)}>
              <Star className="h-3 w-3 fill-current" />
              Starred
            </div>
          ) : null}

          <MessageBody
            message={message}
            own={own}
            displayContent={displayContent}
            translatedContent={translatedContent}
            mediaRoom={mediaRoom}
            mutedTextColor={mutedTextColor}
            textCardClass={textCardClass}
            isLightTheme={isLightTheme}
            renderTimestamp={renderTimestamp}
            onSyncMedia={onSyncMedia}
            onVote={onVote}
          />

          {!isLocalPending ? (
            <>
              <MessageActions
                isHovered={isHovered}
                showMenu={showMenu}
                onToggleMenu={() => setShowMenu((value) => !value)}
                onCloseMenu={() => setShowMenu(false)}
                onForward={onForward}
                onEdit={onEdit}
                onOpenThread={onOpenThread}
                onReport={onReport}
                onStar={onStar}
                onReact={handleReact}
                onReply={onReply}
                isLightTheme={isLightTheme}
              />

              <MessageReactions reactions={message.reactions} onReact={handleReact} isLightTheme={isLightTheme} />
            </>
          ) : null}

          {message.expiresAt ? <div className={cn("mt-2 text-[11px]", mutedTextColor)}>Disappearing</div> : null}
        </div>
      </motion.div>
    </div>
  );
}

export default React.memo(MessageBubble);
