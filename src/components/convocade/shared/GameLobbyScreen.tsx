import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Clock, Play, Smartphone, Users, Volume2, VolumeX } from "lucide-react";
import type { ChatSummary, UserProfile } from "../../../lib/appTypes";
import { getDisplayName } from "../../../utils/users";
import { cn } from "../../../utils/cn";
import type { ConvoCadeGame } from "../data";
import type { GameFeedback } from "../feedback";
import type { ConvoCadeActiveSession, ConvoCadeCoreGameId } from "../types";

type GameLobbyScreenProps = {
  games: readonly ConvoCadeGame[];
  user: UserProfile;
  continueSessions: ConvoCadeActiveSession[];
  pendingInvites: ChatSummary[];
  feedback: GameFeedback;
  onSelectGame: (gameId: ConvoCadeCoreGameId) => void;
  onResumeSession: (gameId: ConvoCadeCoreGameId) => void;
  onOpenInvite: (chatId: string) => void;
};

function GameObjectPreview({ gameId }: { gameId: ConvoCadeCoreGameId }) {
  if (gameId === "chess") {
    return (
      <div className="cc-wood-frame mx-auto grid h-24 w-24 grid-cols-4 grid-rows-4 overflow-hidden rounded-lg p-1" aria-hidden="true">
        {Array.from({ length: 16 }).map((_, idx) => {
          const r = Math.floor(idx / 4);
          const c = idx % 4;
          const dark = (r + c) % 2 === 1;
          return (
            <div key={idx} className={cn("grid place-items-center text-[13px] leading-none", dark ? "cc-wood-dark" : "cc-wood-light")}>
              {idx === 1 ? <span className="font-bold text-[#17211E]">♞</span> : null}
              {idx === 6 ? <span className="font-bold text-[#17211E]">♛</span> : null}
              {idx === 10 ? <span className="font-bold text-[#FBFCF8] drop-shadow-[0_1px_1px_rgba(23,33,30,0.9)]">♔</span> : null}
              {idx === 13 ? <span className="font-bold text-[#FBFCF8] drop-shadow-[0_1px_1px_rgba(23,33,30,0.9)]">♙</span> : null}
            </div>
          );
        })}
      </div>
    );
  }

  if (gameId === "tictactoe") {
    return (
      <div className="cc-slate-board mx-auto grid h-24 w-24 grid-cols-3 grid-rows-3 rounded-xl border-[5px] p-1.5" aria-hidden="true">
        {["X", "", "O", "", "X", "", "O", "", "X"].map((mark, idx) => (
          <div
            key={idx}
            className={cn(
              "grid place-items-center font-bold",
              idx % 3 !== 2 && "border-r border-[#FBFCF8]/35",
              idx < 6 && "border-b border-[#FBFCF8]/35"
            )}
          >
            {mark === "X" ? (
              <span className="cc-display text-sm font-extrabold text-[#FBFCF8]">X</span>
            ) : mark === "O" ? (
              <span className="cc-display text-sm font-extrabold text-[#F2A900]">O</span>
            ) : null}
          </div>
        ))}
      </div>
    );
  }

  if (gameId === "drawguess") {
    return (
      <div className="cc-sketchbook relative mx-auto flex h-24 w-24 flex-col overflow-hidden rounded-lg pt-3" aria-hidden="true">
        <div className="cc-sketch-rings absolute inset-x-0 top-1 h-2" />
        <svg viewBox="0 0 80 60" className="h-full w-full p-2">
          <path d="M14 42 Q26 12 44 28 T68 20" fill="none" stroke="#E5533D" strokeWidth="4" strokeLinecap="round" />
          <circle cx="24" cy="24" r="5" fill="#F2A900" />
          <path d="M18 48 L60 46" fill="none" stroke="#163F35" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  return (
    <div className="mx-auto flex h-24 w-full max-w-[116px] flex-col items-center justify-center gap-1.5" aria-hidden="true">
      <div className="flex gap-1">
        {[
          { l: "W", c: "cc-letter-tile-exact" },
          { l: "O", c: "cc-letter-tile-present" },
          { l: "R", c: "cc-letter-tile-absent" },
          { l: "D", c: "cc-letter-tile-exact" },
        ].map((t, idx) => (
          <span key={idx} className={cn("cc-letter-tile grid h-7 w-7 place-items-center rounded-md text-xs font-extrabold", t.c)}>
            {t.l}
          </span>
        ))}
      </div>
      <div className="flex gap-1">
        {[
          { l: "P", c: "cc-letter-tile-absent" },
          { l: "L", c: "cc-letter-tile-exact" },
          { l: "A", c: "cc-letter-tile-exact" },
          { l: "Y", c: "cc-letter-tile-present" },
        ].map((t, idx) => (
          <span key={idx} className={cn("cc-letter-tile grid h-7 w-7 place-items-center rounded-md text-xs font-extrabold", t.c)}>
            {t.l}
          </span>
        ))}
      </div>
    </div>
  );
}

const TILE_THEME: Record<ConvoCadeCoreGameId, { cardBg: string; badgeBg: string; badgeText: string }> = {
  chess: {
    cardBg: "bg-[#EAD3B1]/25 dark:bg-[#875B37]/20",
    badgeBg: "bg-[#163F35]",
    badgeText: "text-[#FBFCF8]",
  },
  tictactoe: {
    cardBg: "bg-[#1F322C]/10 dark:bg-[#1F322C]/60",
    badgeBg: "bg-[#F2A900]",
    badgeText: "text-[#17211E]",
  },
  drawguess: {
    cardBg: "bg-[#E5533D]/10 dark:bg-[#E5533D]/14",
    badgeBg: "bg-[#E5533D]",
    badgeText: "text-[#FBFCF8]",
  },
  wordclash: {
    cardBg: "bg-[#163F35]/10 dark:bg-[#5FC2A0]/12",
    badgeBg: "bg-[#163F35]",
    badgeText: "text-[#FBFCF8]",
  },
};

export default function GameLobbyScreen({
  games,
  user,
  continueSessions,
  pendingInvites,
  feedback,
  onSelectGame,
  onResumeSession,
  onOpenInvite,
}: GameLobbyScreenProps) {
  const reducedMotion = useReducedMotion();

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto px-4 pb-24 pt-4 sm:px-6 sm:pt-6 lg:pb-8">
      <div className="mx-auto w-full max-w-5xl space-y-6">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#E5533D]">
              ConvoCade Table
            </p>
            <h1 className="cc-display mt-0.5 text-2xl font-extrabold text-[var(--cc-table-text)] sm:text-3xl">
              Pull up a chair
            </h1>
            <p className="mt-0.5 text-sm text-[var(--cc-table-muted)]">
              Four tactile games built for quick matches or friendly rematches.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={feedback.toggleSound}
              aria-pressed={feedback.soundEnabled}
              aria-label={feedback.soundEnabled ? "Turn sound off" : "Turn sound on"}
              className={cn(
                "inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 px-3 py-2 text-xs font-bold transition-[transform,opacity]",
                feedback.soundEnabled
                  ? "border-[#163F35] bg-[#163F35] text-[#FBFCF8]"
                  : "border-[var(--cc-table-border)] bg-[var(--cc-table-card)] text-[var(--cc-table-muted)]"
              )}
            >
              {feedback.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              <span className="hidden sm:inline">{feedback.soundEnabled ? "Sound on" : "Muted"}</span>
            </button>
            <button
              type="button"
              onClick={feedback.toggleVibration}
              aria-pressed={feedback.vibrationEnabled}
              aria-label={feedback.vibrationEnabled ? "Turn vibration off" : "Turn vibration on"}
              className={cn(
                "inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 px-3 py-2 text-xs font-bold transition-[transform,opacity]",
                feedback.vibrationEnabled
                  ? "border-[#F2A900] bg-[#F2A900] text-[#17211E]"
                  : "border-[var(--cc-table-border)] bg-[var(--cc-table-card)] text-[var(--cc-table-muted)]"
              )}
            >
              <Smartphone className="h-4 w-4" />
              <span className="hidden sm:inline">{feedback.vibrationEnabled ? "Haptics on" : "Haptics off"}</span>
            </button>
          </div>
        </header>

        {/* Continue playing */}
        {continueSessions.length > 0 ? (
          <section aria-labelledby="cc-continue-heading" className="space-y-2.5">
            <h2 id="cc-continue-heading" className="cc-display text-sm font-bold uppercase tracking-[0.14em] text-[var(--cc-table-muted)]">
              Continue playing
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {continueSessions.map((session) => {
                const game = games.find((entry) => entry.id === session.gameId);
                if (!game) return null;
                return (
                  <button
                    key={session.gameId}
                    type="button"
                    onClick={() => {
                      feedback.playTap();
                      onResumeSession(session.gameId);
                    }}
                    className="cc-card flex min-h-[68px] items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition-[transform,opacity] hover:-translate-y-0.5 active:translate-y-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#163F35] text-[#FBFCF8]">
                        <Play className="h-4 w-4 fill-current" />
                      </span>
                      <div className="min-w-0">
                        <p className="cc-display truncate text-base font-bold text-[var(--cc-table-text)]">
                          {game.title}
                        </p>
                        <p className="truncate text-xs text-[var(--cc-table-muted)]">
                          {session.savedLabel} · vs {session.opponentName}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#F2A900] px-3 py-2 text-xs font-bold text-[#17211E]">
                      Resume
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* Four distinct game tiles */}
        <section aria-labelledby="cc-games-heading" className="space-y-3">
          <h2 id="cc-games-heading" className="cc-display text-sm font-bold uppercase tracking-[0.14em] text-[var(--cc-table-muted)]">
            Choose a game
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {games.map((game, index) => {
              const style = TILE_THEME[game.id];
              return (
                <motion.button
                  key={game.id}
                  type="button"
                  initial={reducedMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reducedMotion ? 0 : 0.24, delay: reducedMotion ? 0 : index * 0.04 }}
                  whileTap={reducedMotion ? undefined : { scale: 0.98 }}
                  onClick={() => {
                    feedback.playTap();
                    onSelectGame(game.id);
                  }}
                  className="cc-card group flex min-h-[210px] flex-col justify-between overflow-hidden rounded-[22px] p-4 text-left transition-[transform,opacity] hover:-translate-y-1 sm:p-5"
                >
                  <div className="flex w-full items-start justify-between gap-3">
                    <span className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em]", style.badgeBg, style.badgeText)}>
                      {game.objectLabel}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--cc-table-muted)]">
                      <Clock className="h-3.5 w-3.5" />
                      {game.duration}
                    </span>
                  </div>

                  <div className={cn("my-3 flex items-center justify-center rounded-2xl py-4", style.cardBg)}>
                    <GameObjectPreview gameId={game.id} />
                  </div>

                  <div className="flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="cc-display text-xl font-extrabold text-[var(--cc-table-text)]">
                        {game.title}
                      </h3>
                      <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-[var(--cc-table-muted)]">
                        {game.tagline} — {game.description}
                      </p>
                    </div>
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#163F35] text-[#FBFCF8] transition-transform group-hover:translate-x-0.5">
                      <ArrowRight className="h-5 w-5" />
                    </span>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* Pending invites */}
        <section aria-labelledby="cc-invites-heading" className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 id="cc-invites-heading" className="cc-display text-sm font-bold uppercase tracking-[0.14em] text-[var(--cc-table-muted)]">
              Pending invites
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--cc-table-border)] bg-[var(--cc-table-card)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--cc-table-muted)]">
              <Users className="h-3 w-3" />
              {pendingInvites.length}
            </span>
          </div>

          {pendingInvites.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-[var(--cc-table-border)] bg-[var(--cc-table-card)]/60 px-4 py-5 text-center text-sm text-[var(--cc-table-muted)]">
              No pending game invites yet. Pick any game above and challenge a chat friend.
            </div>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {pendingInvites.map((chat) => {
                const counterpart = !chat.isGroup
                  ? chat.participants.find((p) => p.userId !== user.id)?.user
                  : undefined;
                const title = chat.isGroup ? chat.name || "Group table" : getDisplayName(counterpart, "Friend");
                return (
                  <button
                    key={chat.id}
                    type="button"
                    onClick={() => {
                      feedback.playTap();
                      onOpenInvite(chat.id);
                    }}
                    className="cc-card flex min-h-[60px] items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition-[transform,opacity] hover:-translate-y-0.5"
                  >
                    <div className="min-w-0">
                      <p className="cc-display truncate text-sm font-bold text-[var(--cc-table-text)]">{title}</p>
                      <p className="truncate text-xs text-[var(--cc-table-muted)]">
                        {chat.lastMessagePreview || "Open chat lobby"}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-xl bg-[#163F35] px-3 py-1.5 text-xs font-bold text-[#FBFCF8]">
                      Open
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
