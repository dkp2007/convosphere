import { lazy, Suspense } from "react";
import type { ReactNode } from "react";
import { ExternalLink, Gamepad2, MapPin, Pause, Play, Radio, Youtube } from "lucide-react";
import type { MediaRoomRecord, MessageRecord } from "../../lib/appTypes";
import { buildYouTubeEmbedUrl } from "../../lib/youtube";
import { cn } from "../../utils/cn";
import { isEncryptedMessagePayload } from "../../utils/crypto";
import { getDisplayName } from "../../utils/users";
import Avatar from "../Avatar";
const AudioWaveformPlayer = lazy(() => import("../AudioWaveformPlayer"));
import TicTacToeBoard from "../games/TicTacToeBoard";

function getReplyPreviewCopy(message: MessageRecord) {
  if (!message.replyPreview) return "";
  switch (message.replyPreview.messageType) {
    case "image":
      return "Photo";
    case "video":
      return "Video";
    case "audio":
      return "Voice note";
    case "file":
      return "File";
    case "poll":
      return "Poll";
    case "contact":
      return "Contact";
    case "sticker":
      return "Sticker";
    case "gif":
      return "GIF";
    case "game":
      return "Game";
    default:
      return isEncryptedMessagePayload(message.replyPreview.content)
        ? "Encrypted message"
        : message.replyPreview.content;
  }
}

function getGameTitle(message: MessageRecord) {
  if (!message.gamePayload) {
    return "Game";
  }

  switch (message.gamePayload.type) {
    case "tictactoe":
      return "Tic-Tac-Toe";
    case "ludo":
      return "Ludo";
    case "snakes":
      return "Snakes & Ladders";
    case "drawguess":
      return "Draw & Guess";
    case "wordclash":
      return "Word Clash";
    case "connect4":
      return "Connect 4";
    case "convocade":
      return message.gamePayload.gameTitle;
    default:
      return "Game";
  }
}

function getGameLaunchId(message: MessageRecord) {
  if (!message.gamePayload) return null;
  if (message.gamePayload.type === "convocade") {
    return message.gamePayload.gameId;
  }
  return message.gamePayload.type;
}

type MessageBodyProps = {
  message: MessageRecord;
  own: boolean;
  displayContent: string;
  translatedContent?: string;
  mediaRoom?: MediaRoomRecord | null;
  mutedTextColor: string;
  textCardClass: string;
  isLightTheme: boolean;
  renderTimestamp: (className?: string) => ReactNode;
  onSyncMedia?: (payload: {
    url: string;
    mediaType: "youtube";
    playbackState: "playing" | "paused";
  }) => void;
  onVote: (optionId: string) => void;
};

export default function MessageBody({
  message,
  own,
  displayContent,
  translatedContent,
  mediaRoom,
  mutedTextColor,
  textCardClass,
  isLightTheme,
  renderTimestamp,
  onSyncMedia,
  onVote,
}: MessageBodyProps) {
  const isLocalPending = ["queued", "sending", "failed", "conflict"].includes(message.status);
  const mediaStatusLabel =
    message.mediaScanStatus === "pending" || message.mediaProcessingStatus === "scanning"
      ? "Scanning media"
      : message.mediaTranscodeStatus === "processing" || message.mediaTranscodeStatus === "pending"
        ? "Processing video"
        : message.mediaTranscodeStatus === "not_configured"
          ? "Original video"
          : message.mediaTranscodeStatus === "failed"
            ? "Original available"
            : null;

  const renderArchivedMediaCard = (label: string) => (
    <div className={cn("border border-dashed px-3 py-2 text-sm", "border-app bg-panel-soft text-app-muted")}>
      <p className={cn("font-medium", "text-app")}>{label}</p>
      <p className={cn("mt-1 text-xs", "text-app-muted")}>
        Available on cached devices.
      </p>
      <div className="mt-2 flex justify-end">{renderTimestamp()}</div>
    </div>
  );

  const renderBodyContent = () => {
    if (message.messageType === "contact" && message.sharedContact) {
      return (
        <div className="space-y-2">
          <div
            className={cn(
              "rounded-md px-3 py-3",
              isLightTheme
                ? own
                  ? "border border-[rgba(225,29,72,0.10)] bg-[var(--app-panel)]/75"
                  : "border border-app bg-panel-soft"
                : own
                  ? "bg-[var(--app-panel)]/10"
                  : "border border-white/10 bg-[var(--app-panel)]/[0.03]"
            )}
          >
            <p className={cn("text-[11px] uppercase tracking-[0.18em]", mutedTextColor)}>Shared contact</p>
            <p className="mt-2 text-base font-semibold">{getDisplayName(message.sharedContact)}</p>
            <p className={cn("mt-1 text-sm", isLightTheme ? "text-app-muted" : own ? "text-white/85" : "text-slate-300")}>{message.sharedContact.email}</p>
            <p className={cn("mt-1 text-[11px] uppercase tracking-[0.18em]", mutedTextColor)}>
              ConvoNumber {message.sharedContact.virtualNumber}
            </p>
          </div>
          <div className="flex justify-end">{renderTimestamp()}</div>
        </div>
      );
    }

    if (message.messageType === "poll") {
      return (
        <div className="space-y-3">
          <p className="whitespace-pre-wrap break-words text-[15px] leading-[22px]">{message.content}</p>
          <div className="space-y-2">
            {message.pollOptions.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => {
                  if (!isLocalPending) {
                    onVote(option.id);
                  }
                }}
                disabled={isLocalPending}
                className={cn(
                  "flex w-full items-center justify-between rounded-md border px-3 py-3 text-left text-sm transition",
                  option.selectedByMe ? "border-[var(--app-cyan)]/30 bg-[var(--app-cyan)]/10 text-app" : "border-app bg-panel-soft text-app",
                  isLocalPending ? "cursor-wait opacity-70" : ""
                )}
              >
                <span>{option.label}</span>
                <span className="text-[11px] uppercase tracking-[0.16em]">{option.voteCount}</span>
              </button>
            ))}
          </div>
          <div className="flex justify-end">{renderTimestamp()}</div>
        </div>
      );
    }

    if (message.messageType === "game" && message.gamePayload?.type === "tictactoe") {
      return (
        <div className="space-y-2">
          <TicTacToeBoard message={message} game={message.gamePayload} />
          <div className="flex justify-end">{renderTimestamp()}</div>
        </div>
      );
    }

    if (message.messageType === "game" && message.gamePayload) {
      const launchGameId = getGameLaunchId(message);
      return (
        <div className="space-y-2">
          <div
            className={cn(
              "px-3 py-3 backdrop-blur-md",
              isLightTheme
                ? "border border-app bg-[linear-gradient(145deg,rgba(255,255,255,0.98),rgba(245,245,245,0.92))] shadow-[inset_0_1px_0_rgba(255,255,255,0.78),0_14px_30px_rgba(6,182,212,0.08)]"
                : "border border-white/10 bg-[linear-gradient(145deg,rgba(255,255,255,0.07),rgba(0,0,0,0.22))] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className={cn("text-[11px] uppercase tracking-[0.14em]", "text-app-muted")}>Multiplayer</p>
                <p className={cn("mt-2 truncate text-base font-semibold", "text-app")}>{getGameTitle(message)}</p>
                <p className={cn("mt-1 text-xs leading-5", "text-app-muted")}>
                  Online lobby ready.
                </p>
              </div>
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--app-accent)]/12 text-[var(--app-accent)]">
                <Gamepad2 className="h-4 w-4" />
              </span>
            </div>
            {launchGameId ? (
              <button
                type="button"
                onClick={() => {
                  window.dispatchEvent(
                    new CustomEvent("convosphere:open-game", {
                      detail: { gameId: launchGameId, playMode: "online" },
                    })
                  );
                }}
                className="mt-3 inline-flex items-center gap-2 rounded-full border border-app bg-panel-soft px-3 py-2 text-xs font-black text-app transition hover:bg-[var(--app-panel)]"
              >
                <Gamepad2 className="h-3.5 w-3.5" />
                Open game
              </button>
            ) : null}
          </div>
          <div className="flex justify-end">{renderTimestamp()}</div>
        </div>
      );
    }

    if (message.messageType === "sticker") {
      return (
        <div className="space-y-1">
          <div className="flex justify-center rounded-[1.25rem] bg-[var(--app-panel)]/30 px-5 py-4 text-6xl drop-shadow-sm">
            {displayContent || String.fromCodePoint(0x1f642)}
          </div>
          <div className="flex justify-end">{renderTimestamp()}</div>
        </div>
      );
    }

    if (message.messageType === "gif") {
      return (
        <div className="space-y-2">
          {displayContent.startsWith("http") ? (
            <img src={displayContent} alt="GIF" className="max-h-72 w-full rounded-md object-cover" />
          ) : (
            <div className="rounded-[1rem] border border-app bg-panel-soft px-4 py-5 text-center text-sm text-app-muted">
              {displayContent || "GIF"}
            </div>
          )}
          <div className="flex justify-end">{renderTimestamp()}</div>
        </div>
      );
    }

    if (message.messageType === "image") {
      if (message.mediaScanStatus === "blocked") {
        return renderArchivedMediaCard("Image blocked by file scanning");
      }
      if (!message.attachmentUrl) {
        return renderArchivedMediaCard("Image");
      }
      return (
        <div className="relative overflow-hidden rounded-md">
          <img src={message.attachmentUrl} alt={message.fileName || "image"} className="max-h-72 w-full rounded-md object-cover" />
          {mediaStatusLabel ? (
            <div className="absolute left-1 top-1 rounded-full border border-app bg-[var(--app-panel)] px-2 py-1 text-[10px] uppercase tracking-[0.14em] text-app-muted backdrop-blur-sm">
              {mediaStatusLabel}
            </div>
          ) : null}
          <div className={cn("absolute bottom-1 right-1 rounded-full px-2 py-1 backdrop-blur-sm", "border border-app bg-[var(--app-panel)]")}>
            {renderTimestamp()}
          </div>
        </div>
      );
    }

    if (message.messageType === "video") {
      if (message.mediaScanStatus === "blocked") {
        return renderArchivedMediaCard("Video blocked by file scanning");
      }
      if (!message.attachmentUrl) {
        return renderArchivedMediaCard("Video");
      }
      return (
        <div className="space-y-2">
          <div className="overflow-hidden rounded-md">
            <video controls poster={message.thumbnailUrl ?? undefined} className="max-h-72 w-full rounded-md">
              <source src={message.attachmentUrl} />
            </video>
          </div>
          {mediaStatusLabel ? (
            <p className="text-[11px] uppercase tracking-[0.16em] text-app-muted">{mediaStatusLabel}</p>
          ) : null}
          <div className="flex justify-end">{renderTimestamp()}</div>
        </div>
      );
    }

    if (message.messageType === "audio") {
      if (message.mediaScanStatus === "blocked") {
        return renderArchivedMediaCard("Voice note blocked by file scanning");
      }
      if (!message.attachmentUrl) {
        return renderArchivedMediaCard("Voice note");
      }
      return (
        <div className="space-y-2">
          <div className="flex items-start gap-3">
            <Avatar user={message.sender} fallback={getDisplayName(message.sender, "U")} size="sm" />
  <Suspense fallback={<div className="h-10 w-full animate-pulse rounded-lg bg-panel-soft" />}>
            <AudioWaveformPlayer
              audioUrl={message.attachmentUrl}
              waveform={message.audioWaveform}
              className="w-full min-w-[220px]"
            />
  </Suspense>
          </div>
          {message.audioTranscription ? (
            <div className="rounded-[0.85rem] border border-app bg-panel-soft px-3 py-2 text-xs leading-5 text-app-muted">
              {message.audioTranscription}
            </div>
          ) : null}
          <div className="flex justify-end">{renderTimestamp()}</div>
        </div>
      );
    }

    if (message.messageType === "file") {
      if (message.mediaScanStatus === "blocked") {
        return renderArchivedMediaCard("File blocked by file scanning");
      }
      if (!message.attachmentUrl) {
        return renderArchivedMediaCard(message.fileName || "File");
      }
      return (
        <div className="space-y-2">
          <a
            href={message.attachmentUrl}
            download={message.fileName || "attachment"}
            className="inline-flex items-center gap-2 text-[var(--app-cyan)] underline underline-offset-4"
          >
            {message.fileName || "Download attachment"}
          </a>
          <div className="flex justify-end">{renderTimestamp()}</div>
        </div>
      );
    }

    if (message.messageType === "location") {
      return (
        <div className="space-y-2">
          <a
            href={`https://maps.google.com/?q=${encodeURIComponent(message.content)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 text-[var(--app-cyan)] underline underline-offset-4"
          >
            <MapPin className="h-4 w-4" />
            Open shared location
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <div className="flex justify-end">{renderTimestamp()}</div>
        </div>
      );
    }

    if (message.messageType === "youtube") {
      const embedUrl = buildYouTubeEmbedUrl(message.content);
      const isSynced = mediaRoom?.mediaType === "youtube" && mediaRoom.currentMediaUrl === message.content;

      return (
        <div className="space-y-3">
          {embedUrl ? (
            <iframe
              src={embedUrl}
              title="Shared YouTube video"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              className="aspect-video w-full min-w-[260px] rounded-md"
            />
          ) : null}
          <div className="flex flex-wrap gap-2">
            <a
              href={message.content}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-app bg-panel-soft px-3 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--app-cyan)]"
            >
              <Youtube className="h-4 w-4" />
              Open on YouTube
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            {onSyncMedia ? (
              <button
                type="button"
                onClick={() =>
                  onSyncMedia({
                    url: message.content,
                    mediaType: "youtube",
                    playbackState: isSynced && mediaRoom?.playbackState === "playing" ? "paused" : "playing",
                  })
                }
                className={cn(
                  "inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold uppercase tracking-[0.18em]",
                  isSynced ? "bg-[var(--app-cyan)] text-white" : "border border-app bg-panel-soft text-app"
                )}
              >
                {isSynced ? <Radio className="h-3.5 w-3.5" /> : <Youtube className="h-3.5 w-3.5" />}
                {isSynced ? (
                  mediaRoom?.playbackState === "playing" ? (
                    <Pause className="h-3.5 w-3.5" />
                  ) : (
                    <Play className="h-3.5 w-3.5" />
                  )
                ) : null}
                {isSynced ? (mediaRoom?.playbackState === "playing" ? "Pause Sync" : "Play Sync") : "Sync to Room"}
              </button>
            ) : null}
          </div>
          <div className="flex justify-end">{renderTimestamp()}</div>
        </div>
      );
    }

    return (
      <div className="relative pt-0.5">
        <span className="whitespace-pre-wrap break-words text-[15px] leading-[22px]">
          {displayContent}
        </span>
        <div className="float-right ml-3 mt-2 flex h-4 items-end gap-1.5">
          {message.editedAt ? <span className={cn("text-[10px] uppercase tracking-[0.16em]", mutedTextColor)}>Edited</span> : null}
          {renderTimestamp("-mb-[1px]")}
        </div>
        <div className="clear-both" />
      </div>
    );
  };

  return (
    <>
      {message.replyPreview ? (
        <div
          className={cn(
            "mb-1 flex cursor-pointer flex-col border px-2.5 py-2 shadow-[0_8px_20px_rgba(0,0,0,0.12)]",
            own
              ? "border-app bg-[linear-gradient(135deg,rgb(var(--app-cyan-rgb)/0.08),rgb(var(--app-accent-rgb)/0.08)),var(--app-panel)]"
              : "border-app bg-[linear-gradient(135deg,rgb(var(--app-cyan-rgb)/0.08),rgba(255,255,255,0.02)),var(--app-panel)]"
          )}
        >
          <span className={cn("text-[13px] font-semibold", own ? ("text-[var(--app-accent)]") : "text-[var(--app-cyan)]")}>
            {message.replyPreview.senderName}
          </span>
          <span className={cn("mt-1 line-clamp-1 text-[13px]", isLightTheme ? "text-app-muted" : own ? "text-white/88" : "text-slate-400")}>{getReplyPreviewCopy(message)}</span>
        </div>
      ) : null}

      <div className="pr-1 sm:pr-2">{renderBodyContent()}</div>

      {translatedContent && translatedContent !== displayContent ? (
        <div
          className={cn(
            "mt-2 rounded-[1rem] px-3.5 py-2.5 text-xs leading-5 backdrop-blur-[1px]",
            textCardClass,
            isLightTheme ? "text-app-muted" : own ? "text-white/80" : "text-slate-400"
          )}
        >
          <span className="mb-1 block text-[10px] uppercase tracking-[0.18em] opacity-65">Translated</span>
          {translatedContent}
        </div>
      ) : null}
    </>
  );
}
