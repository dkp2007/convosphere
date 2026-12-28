import { motion, useReducedMotion } from "framer-motion";
import { Award, Home, RotateCcw, Share2 } from "lucide-react";
import type { ConvoCadeResult } from "../types";
import type { GameFeedback } from "../feedback";
import { cn } from "../../../utils/cn";

type GameResultOverlayProps = {
  gameTitle: string;
  result: ConvoCadeResult;
  feedback: GameFeedback;
  canShareToChat?: boolean;
  onRematch: () => void;
  onShareToChat?: () => void;
  onBackToLobby: () => void;
};

export default function GameResultOverlay({
  gameTitle,
  result,
  feedback,
  canShareToChat = false,
  onRematch,
  onShareToChat,
  onBackToLobby,
}: GameResultOverlayProps) {
  const reducedMotion = useReducedMotion();

  const accentBg =
    result.outcome === "win"
      ? "bg-[#F2A900] text-[#17211E]"
      : result.outcome === "loss"
        ? "bg-[#E5533D] text-[#FBFCF8]"
        : "bg-[#163F35] text-[#FBFCF8]";

  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reducedMotion ? 0 : 0.2 }}
      className="flex h-full min-h-0 flex-col items-center justify-center overflow-y-auto px-4 py-6"
    >
      <motion.section
        role="dialog"
        aria-label={`${gameTitle} result`}
        initial={reducedMotion ? false : { opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: reducedMotion ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="cc-card w-full max-w-md overflow-hidden rounded-[26px] text-center"
      >
        <div className={cn("px-6 pb-6 pt-7", accentBg)}>
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-black/15">
            <Award className="h-9 w-9" aria-hidden="true" />
          </div>
          <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.18em] opacity-85">
            {gameTitle} · Match complete
          </p>
          <h2 className="cc-display mt-1 text-3xl font-extrabold">{result.headline}</h2>
          <p className="mt-1.5 text-sm font-medium opacity-90">{result.subline}</p>
        </div>

        <div className="space-y-5 p-5 sm:p-6">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {result.scores.map((item) => (
              <div
                key={item.label}
                className={cn(
                  "rounded-2xl border-2 px-3 py-3",
                  item.highlight
                    ? "border-[#163F35] bg-[#163F35]/10"
                    : "border-[var(--cc-table-border)] bg-[var(--cc-table-raised)]"
                )}
              >
                <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--cc-table-muted)]">
                  {item.label}
                </p>
                <p className="cc-display mt-0.5 text-xl font-extrabold tabular-nums text-[var(--cc-table-text)]">
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid gap-2.5">
            <button
              type="button"
              onClick={() => {
                feedback.playMove();
                onRematch();
              }}
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#163F35] px-5 text-sm font-extrabold text-[#FBFCF8] shadow-[0_4px_0_#0D2620] transition-[transform,opacity] hover:opacity-95 active:translate-y-0.5"
            >
              <RotateCcw className="h-4 w-4" />
              <span className="cc-display">Rematch</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              {canShareToChat && onShareToChat ? (
                <button
                  type="button"
                  onClick={() => {
                    feedback.playTap();
                    onShareToChat();
                  }}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-[#F2A900] bg-[#F2A900] px-4 text-sm font-bold text-[#17211E] transition-[transform,opacity] hover:opacity-92"
                >
                  <Share2 className="h-4 w-4" />
                  Share to chat
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  feedback.playTap();
                  onBackToLobby();
                }}
                className={cn(
                  "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-[var(--cc-table-border)] bg-[var(--cc-table-raised)] px-4 text-sm font-bold text-[var(--cc-table-text)] transition-[transform,opacity] hover:opacity-88",
                  !(canShareToChat && onShareToChat) && "col-span-2"
                )}
              >
                <Home className="h-4 w-4" />
                Back to lobby
              </button>
            </div>
          </div>
        </div>
      </motion.section>
    </motion.div>
  );
}
