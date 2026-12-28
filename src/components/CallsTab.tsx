import { useMemo, useState } from "react";
import {
  ArrowLeft,
  MessageSquare,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  Search,
  Video,
} from "lucide-react";
import { format, isToday, isYesterday } from "date-fns";
import type { CallHistoryRecord, ChatSummary } from "../lib/appTypes";
import { useThemeContext } from "../contexts/ThemeContext";
import { cn } from "../utils/cn";
import Avatar from "./Avatar";

type CallsTabProps = {
  callHistory: CallHistoryRecord[];
  chats: ChatSummary[];
  onOpenChat: (chatId: string) => void;
  onStartCall: (chatId: string, mode: "voice" | "video") => void;
};

type CallFilter = "all" | "missed" | "voice" | "video";

const FILTERS: Array<{ id: CallFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "missed", label: "Missed" },
  { id: "voice", label: "Voice" },
  { id: "video", label: "Video" },
];

function getSectionLabel(timestamp: number) {
  if (isToday(timestamp)) return "Today";
  if (isYesterday(timestamp)) return "Yesterday";
  return "Earlier";
}

function formatDuration(durationSeconds: number | null) {
  if (!durationSeconds || durationSeconds < 1) return "No answer";
  const minutes = Math.floor(durationSeconds / 60);
  const seconds = durationSeconds % 60;
  return minutes > 0 ? `${minutes}m ${String(seconds).padStart(2, "0")}s` : `${seconds}s`;
}

function getDirectionMeta(call: CallHistoryRecord) {
  if (call.isMissed) {
    return {
      icon: PhoneMissed,
      line: "text-[var(--app-accent)]",
    };
  }

  if (call.direction === "incoming") {
    return {
      icon: PhoneIncoming,
      line: "text-app-muted",
    };
  }

  return {
    icon: PhoneOutgoing,
    line: "text-app-muted",
  };
}

export default function CallsTab({
  callHistory,
  onOpenChat,
  onStartCall,
}: CallsTabProps) {
  const { theme } = useThemeContext();
  const isLightTheme = theme === "light";
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<CallFilter>("all");
  const [selectedCallId, setSelectedCallId] = useState<string | null>(callHistory[0]?.id ?? null);
  const [showMobileDetail, setShowMobileDetail] = useState(false);

  const filteredCalls = useMemo(() => {
    const term = search.trim().toLowerCase();
    return callHistory.filter((call) => {
      const matchesFilter =
        filter === "all" ? true : filter === "missed" ? call.isMissed : call.mode === filter;
      if (!matchesFilter) return false;
      if (!term) return true;
      return [
        call.title,
        call.subtitle,
        call.counterpart?.virtualNumber ?? "",
        call.participants.map((participant) => participant.displayName || participant.username).join(" "),
      ]
        .join(" ")
        .toLowerCase()
        .includes(term);
    });
  }, [callHistory, filter, search]);

  const groupedCalls = useMemo(() => {
    const groups = new Map<string, CallHistoryRecord[]>();
    for (const call of filteredCalls) {
      const label = getSectionLabel(call.startedAt);
      const bucket = groups.get(label) ?? [];
      bucket.push(call);
      groups.set(label, bucket);
    }
    return Array.from(groups.entries());
  }, [filteredCalls]);

  const selectedCall =
    filteredCalls.find((call) => call.id === selectedCallId) ??
    callHistory.find((call) => call.id === selectedCallId) ??
    filteredCalls[0] ??
    callHistory[0] ??
    null;

  const selectCall = (callId: string) => {
    setSelectedCallId(callId);
    setShowMobileDetail(true);
  };

  return (
    <section className="convo-calls-view flex h-full min-h-0 flex-col overflow-hidden border border-app bg-app xl:grid xl:grid-cols-[minmax(0,1fr)_360px]">
      <main className="flex min-h-0 flex-col border-b border-app bg-panel-strong xl:border-b-0 xl:border-r">
        <header className="flex h-[60px] shrink-0 items-center px-5">
          <h1 className="font-display text-2xl font-semibold text-app">Calls</h1>
        </header>

        <div className="border-b border-app px-4 pb-4">
          <div className="flex items-center gap-3 rounded-xl border border-app bg-panel-soft px-4 py-2.5 transition focus-within:bg-[var(--app-panel)] focus-within:ring-1 focus-within:ring-[var(--app-cyan)]/20">
            <Search className="h-4 w-4 text-app-muted" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search calls..."
              className="w-full bg-transparent text-sm text-app outline-none placeholder:text-app-muted"
            />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {FILTERS.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setFilter(option.id)}
                className={cn(
                  "rounded-xl border px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] transition",
                  filter === option.id
                    ? "border-[var(--app-accent)] bg-[var(--app-accent)] text-primary-foreground shadow-sm"
                    : "border-app bg-panel-soft text-app-muted hover:bg-[var(--app-panel)] hover:text-app"
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto pb-24 scrollbar-thin lg:pb-0">
          {groupedCalls.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <PhoneCall className="h-10 w-10 text-app-muted" />
              <h2 className="mt-4 text-xl font-medium text-app">No calls</h2>
            </div>
          ) : (
            groupedCalls.map(([label, calls]) => (
              <div key={label}>
                <div className="px-5 pb-2 pt-4 text-[12px] font-semibold uppercase tracking-[0.2em] text-[var(--app-accent)]">
                  {label}
                </div>
                <div className="flex flex-col">
                  {calls.map((call) => {
                    const directionMeta = getDirectionMeta(call);
                    const DirectionIcon = directionMeta.icon;

                    return (
                      <div
                        key={call.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => selectCall(call.id)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            selectCall(call.id);
                          }
                        }}
                        className={cn(
                          "flex w-full items-center gap-4 px-4 py-3 text-left transition hover:bg-panel-soft focus:outline-none focus:ring-1 focus:ring-[var(--app-cyan)]/20",
                          selectedCall?.id === call.id ? "bg-[var(--app-panel)]" : ""
                        )}
                      >
                        <Avatar user={call.counterpart || undefined} fallback={call.title} size="md" />

                        <div className="flex min-w-0 flex-1 flex-col border-b border-app pb-3 pt-1">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className={cn("truncate font-medium", call.isMissed ? "text-[var(--app-accent)]" : "text-app")}>
                                {call.title}
                              </div>
                              <div className="mt-1 flex items-center gap-2 text-[13px] text-app-muted">
                                <DirectionIcon className={cn("h-3.5 w-3.5", directionMeta.line)} />
                                <span className="truncate">
                                  {call.mode === "video" ? "Video" : "Voice"} / {format(call.startedAt, "MMM d, h:mm a")}
                                </span>
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  onStartCall(call.chatId, "voice");
                                }}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-app-muted transition hover:bg-panel-soft hover:text-app"
                                aria-label={`Call ${call.title}`}
                              >
                                <Phone className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  onStartCall(call.chatId, "video");
                                }}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-app-muted transition hover:bg-panel-soft hover:text-app"
                                aria-label={`Video call ${call.title}`}
                              >
                                <Video className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </main>

      <aside className={cn("min-h-0 flex-col bg-app", showMobileDetail ? "flex" : "hidden xl:flex")}>
        <div className="border-b border-app px-5 py-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowMobileDetail(false)}
              className="xl:hidden inline-flex items-center justify-center p-2 -ml-2 text-app-muted hover:text-app"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <p className="text-[11px] uppercase tracking-[0.2em] text-app-muted m-0">Info</p>
          </div>
          {selectedCall ? (
            <div className="mt-4">
              <div className="flex items-center gap-3">
                <Avatar user={selectedCall.counterpart || undefined} fallback={selectedCall.title} size="lg" />
                <div className="min-w-0">
                  <h2 className="truncate text-xl font-semibold text-app">{selectedCall.title}</h2>
                  <p className="truncate text-sm text-app-muted">
                    {selectedCall.counterpart?.virtualNumber
                      ? `#${selectedCall.counterpart.virtualNumber}`
                      : selectedCall.subtitle}
                  </p>
                </div>
              </div>

              <div className="mt-5 grid gap-2">
                <div className="rounded-xl border border-app bg-panel-soft px-4 py-3">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-app-muted">When</p>
                  <p className="mt-1 text-sm text-app">{format(selectedCall.startedAt, "MMM d / h:mm a")}</p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-app bg-panel-soft px-4 py-3">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-app-muted">Time</p>
                    <p className="mt-1 text-sm text-app">{formatDuration(selectedCall.durationSeconds)}</p>
                  </div>
                  <div className="rounded-xl border border-app bg-panel-soft px-4 py-3">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-app-muted">Type</p>
                    <p className="mt-1 text-sm text-app">
                      {selectedCall.mode === "video" ? "Video" : "Voice"} / {selectedCall.direction}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-app-muted">
                  {selectedCall.connectionMode.toUpperCase()} / {selectedCall.participantCount} / {selectedCall.lastQuality}
                </p>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => onStartCall(selectedCall.chatId, "voice")}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--app-accent)] px-3 py-3 text-sm font-medium text-primary-foreground transition hover:brightness-110 shadow-sm"
                >
                  <Phone className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onStartCall(selectedCall.chatId, "video")}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-app bg-panel-soft px-3 py-3 text-sm font-medium text-app transition hover:bg-[var(--app-panel)]"
                >
                  <Video className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenChat(selectedCall.chatId)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-app bg-panel-soft px-3 py-3 text-sm font-medium text-app transition hover:bg-[var(--app-panel)]"
                >
                  <MessageSquare className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm text-app-muted">Select a call.</p>
          )}
        </div>
      </aside>
    </section>
  );
}
