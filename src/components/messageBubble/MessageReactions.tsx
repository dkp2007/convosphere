import type { MessageRecord } from "../../lib/appTypes";

type MessageReactionsProps = {
  reactions: MessageRecord["reactions"];
  onReact: (emoji: string) => void;
  isLightTheme?: boolean;
};

export default function MessageReactions({ reactions, onReact }: MessageReactionsProps) {
  if (reactions.length === 0) {
    return null;
  }

  return (
    <div className="absolute -bottom-3 right-0 flex items-center gap-1 rounded-full border border-app bg-panel-strong px-2 py-0.5 text-app shadow-sm">
      {reactions.map((reaction) => (
        <button
          key={reaction.emoji}
          type="button"
          onClick={() => onReact(reaction.emoji)}
          className="inline-flex h-5 min-w-5 items-center justify-center text-[12px] leading-none transition hover:scale-110"
        >
          {reaction.emoji}
        </button>
      ))}
      {reactions.length > 1 ? (
        <span className="text-[10px] font-medium text-app-muted">
          {reactions.reduce((total, reaction) => total + reaction.count, 0)}
        </span>
      ) : null}
    </div>
  );
}
