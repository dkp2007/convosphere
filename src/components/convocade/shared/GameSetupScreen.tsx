import { useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, Bot, Globe, Play, Users } from "lucide-react";
import type { ChatSummary, UserProfile } from "../../../lib/appTypes";
import { getDisplayName } from "../../../utils/users";
import { cn } from "../../../utils/cn";
import type { ConvoCadeGame } from "../data";
import type { GameFeedback } from "../feedback";
import type { ConvoCadeDifficulty, ConvoCadePlayMode } from "../types";

type GameSetupScreenProps = {
  game: ConvoCadeGame;
  user: UserProfile;
  lobbies: ChatSummary[];
  mode: ConvoCadePlayMode;
  difficulty: ConvoCadeDifficulty;
  selectedChatId: string | null;
  playerTwoName: string;
  feedback: GameFeedback;
  extraOptions?: ReactNode;
  onModeChange: (mode: ConvoCadePlayMode) => void;
  onDifficultyChange: (difficulty: ConvoCadeDifficulty) => void;
  onSelectedChatChange: (chatId: string) => void;
  onPlayerTwoNameChange: (name: string) => void;
  onBack: () => void;
  onStart: () => void;
};

const MODES: Array<{ id: ConvoCadePlayMode; label: string; desc: string; Icon: typeof Bot }> = [
  { id: "computer", label: "Computer", desc: "Solo vs smart AI", Icon: Bot },
  { id: "local", label: "Two players", desc: "Pass & play here", Icon: Users },
  { id: "online", label: "Online", desc: "Invite a chat friend", Icon: Globe },
];

const DIFFICULTIES: Array<{ id: ConvoCadeDifficulty; label: string; desc: string }> = [
  { id: "easy", label: "Easy", desc: "Relaxed" },
  { id: "medium", label: "Medium", desc: "Balanced" },
  { id: "hard", label: "Hard", desc: "Sharp" },
];

export default function GameSetupScreen({
  game,
  user,
  lobbies,
  mode,
  difficulty,
  selectedChatId,
  playerTwoName,
  feedback,
  extraOptions,
  onModeChange,
  onDifficultyChange,
  onSelectedChatChange,
  onPlayerTwoNameChange,
  onBack,
  onStart,
}: GameSetupScreenProps) {
  const reducedMotion = useReducedMotion();
  const [showRules, setShowRules] = useState(false);

  const canStartOnline = mode !== "online" || Boolean(selectedChatId);

  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reducedMotion ? 0 : 0.22 }}
      className="flex h-full min-h-0 flex-col overflow-y-auto px-4 pb-24 pt-4 sm:px-6 sm:pt-6 lg:pb-8"
    >
      <div className="mx-auto w-full max-w-2xl space-y-5">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              feedback.playTap();
              onBack();
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border-2 border-[var(--cc-table-border)] bg-[var(--cc-table-card)] px-3.5 text-sm font-bold text-[var(--cc-table-text)] transition-[transform,opacity] hover:opacity-90"
          >
            <ArrowLeft className="h-4 w-4" />
            Lobby
          </button>

          <button
            type="button"
            onClick={() => setShowRules((v) => !v)}
            className="inline-flex min-h-[44px] items-center rounded-xl border-2 border-[var(--cc-table-border)] bg-[var(--cc-table-card)] px-3.5 text-xs font-bold uppercase tracking-[0.12em] text-[var(--cc-table-muted)]"
          >
            {showRules ? "Hide rules" : "Rules"}
          </button>
        </div>

        <header className="cc-card rounded-[22px] p-5">
          <span className="inline-flex rounded-full bg-[#F2A900] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.12em] text-[#17211E]">
            {game.objectLabel}
          </span>
          <h1 className="cc-display mt-2 text-3xl font-extrabold text-[var(--cc-table-text)]">{game.title}</h1>
          <p className="mt-1 text-sm text-[var(--cc-table-muted)]">{game.description}</p>

          {showRules ? (
            <ol className="mt-4 space-y-2 border-t border-[var(--cc-table-border)] pt-4">
              {game.rules.map((rule, index) => (
                <li key={rule} className="flex items-start gap-2.5 text-sm text-[var(--cc-table-text)]">
                  <span className="cc-display grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#163F35] text-[11px] font-extrabold text-[#FBFCF8]">
                    {index + 1}
                  </span>
                  <span>{rule}</span>
                </li>
              ))}
            </ol>
          ) : null}
        </header>

        {/* Mode selection */}
        <section className="space-y-2.5" aria-labelledby="cc-mode-heading">
          <h2 id="cc-mode-heading" className="cc-display text-xs font-bold uppercase tracking-[0.16em] text-[var(--cc-table-muted)]">
            Game mode
          </h2>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {MODES.map(({ id, label, desc, Icon }) => {
              const active = mode === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    feedback.playTap();
                    onModeChange(id);
                  }}
                  className={cn(
                    "cc-card flex min-h-[76px] flex-col items-start justify-center rounded-2xl p-3.5 text-left transition-[transform,opacity]",
                    active
                      ? "border-[#163F35] bg-[#163F35] text-[#FBFCF8]"
                      : "hover:-translate-y-0.5"
                  )}
                >
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="cc-display text-base font-bold">{label}</span>
                  </div>
                  <span className={cn("mt-1 text-xs", active ? "text-[#FBFCF8]/80" : "text-[var(--cc-table-muted)]")}>
                    {desc}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Difficulty selector for Computer mode */}
        {mode === "computer" ? (
          <section className="space-y-2.5" aria-labelledby="cc-diff-heading">
            <h2 id="cc-diff-heading" className="cc-display text-xs font-bold uppercase tracking-[0.16em] text-[var(--cc-table-muted)]">
              Difficulty
            </h2>
            <div className="grid grid-cols-3 gap-2.5">
              {DIFFICULTIES.map((item) => {
                const active = difficulty === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      feedback.playTap();
                      onDifficultyChange(item.id);
                    }}
                    className={cn(
                      "flex min-h-[58px] flex-col items-center justify-center rounded-2xl border-2 px-2 py-2.5 transition-[transform,opacity]",
                      active
                        ? "border-[#F2A900] bg-[#F2A900] text-[#17211E]"
                        : "border-[var(--cc-table-border)] bg-[var(--cc-table-card)] text-[var(--cc-table-text)]"
                    )}
                  >
                    <span className="cc-display text-sm font-extrabold">{item.label}</span>
                    <span className={cn("text-[11px]", active ? "text-[#17211E]/75" : "text-[var(--cc-table-muted)]")}>
                      {item.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* Local opponent name */}
        {mode === "local" ? (
          <section className="space-y-2" aria-labelledby="cc-local-heading">
            <label htmlFor="cc-player-two" id="cc-local-heading" className="cc-display block text-xs font-bold uppercase tracking-[0.16em] text-[var(--cc-table-muted)]">
              Player 2 name
            </label>
            <input
              id="cc-player-two"
              type="text"
              value={playerTwoName}
              onChange={(event) => onPlayerTwoNameChange(event.target.value)}
              placeholder="Friend"
              className="min-h-[48px] w-full rounded-2xl border-2 border-[var(--cc-table-border)] bg-[var(--cc-table-card)] px-4 text-sm font-medium text-[var(--cc-table-text)] placeholder:text-[var(--cc-table-muted)]"
            />
          </section>
        ) : null}

        {/* Online opponent selector */}
        {mode === "online" ? (
          <section className="space-y-2.5" aria-labelledby="cc-opp-heading">
            <h2 id="cc-opp-heading" className="cc-display text-xs font-bold uppercase tracking-[0.16em] text-[var(--cc-table-muted)]">
              Pick an opponent or chat
            </h2>
            {lobbies.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-[var(--cc-table-border)] bg-[var(--cc-table-card)] p-4 text-sm text-[var(--cc-table-muted)]">
                No matching chats yet. Start a chat with a friend to invite them online, or play Computer / Two players right now.
              </div>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {lobbies.map((chat) => {
                  const counterpart = !chat.isGroup
                    ? chat.participants.find((p) => p.userId !== user.id)?.user
                    : undefined;
                  const title = chat.isGroup ? chat.name || "Group chat" : getDisplayName(counterpart, "Direct chat");
                  const active = selectedChatId === chat.id;
                  return (
                    <button
                      key={chat.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        feedback.playTap();
                        onSelectedChatChange(chat.id);
                      }}
                      className={cn(
                        "flex min-h-[56px] items-center justify-between gap-2 rounded-2xl border-2 px-4 py-2.5 text-left transition-[transform,opacity]",
                        active
                          ? "border-[#163F35] bg-[#163F35] text-[#FBFCF8]"
                          : "border-[var(--cc-table-border)] bg-[var(--cc-table-card)] text-[var(--cc-table-text)]"
                      )}
                    >
                      <span className="cc-display truncate text-sm font-bold">{title}</span>
                      <span className={cn("text-[11px] font-semibold", active ? "text-[#F2A900]" : "text-[var(--cc-table-muted)]")}>
                        {chat.isGroup ? "Group" : "1v1"}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        ) : null}

        {extraOptions}

        {/* Big tactile CTA */}
        <div className="pt-2">
          <button
            type="button"
            disabled={!canStartOnline}
            onClick={() => {
              feedback.playMove();
              onStart();
            }}
            className="inline-flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#163F35] px-6 text-base font-extrabold text-[#FBFCF8] shadow-[0_5px_0_#0D2620] transition-[transform,opacity] hover:opacity-95 active:translate-y-0.5 disabled:opacity-50"
          >
            <Play className="h-5 w-5 fill-current" />
            <span className="cc-display">
              {mode === "online" ? "Send invite & start" : `Play ${game.title}`}
            </span>
          </button>
        </div>
      </div>
    </motion.div>
  );
}
