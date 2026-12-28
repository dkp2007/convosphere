import { useState } from "react";
import { BookImage, Check, Clipboard, Gamepad2, Link2, UserPlus, Users2 } from "lucide-react";
import type { UserProfile } from "../lib/appTypes";
import type { FriendRequestRecord } from "../pages/chat/chatTypes";
import Avatar from "./Avatar";
import { cn } from "../utils/cn";
import { getDisplayName } from "../utils/users";

type ChatEmptyStateProps = {
  user: UserProfile;
  hasChats: boolean;
  friends: UserProfile[];
  incomingRequests: FriendRequestRecord[];
  onAddFriend: () => void;
  onOpenChat: (friend: UserProfile) => void;
  onOpenMoments: () => void;
  onOpenGames: () => void;
};

function CopyValue({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void copy()}
      className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-app bg-panel-soft px-3 text-xs font-semibold text-app transition hover:bg-[var(--app-panel)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:translate-y-px"
      aria-label={`Copy ${label}`}
    >
      {copied ? <Check className="h-3.5 w-3.5 text-primary" /> : <Clipboard className="h-3.5 w-3.5" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

export default function ChatEmptyState({
  user,
  hasChats,
  friends,
  incomingRequests,
  onAddFriend,
  onOpenChat,
  onOpenMoments,
  onOpenGames,
}: ChatEmptyStateProps) {
  const inviteLink = `${window.location.origin}/invite/${encodeURIComponent(user.virtualNumber || user.id)}`;

  if (hasChats) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col px-6 py-10 sm:px-10 lg:px-14">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-app-muted">Your space</p>
        <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-app">Pick a chat</h2>
        <p className="mt-2 text-sm text-app-muted">Choose a recent friend or take care of a pending request.</p>

        {friends.length > 0 ? (
          <section className="mt-8">
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-app-muted">Recent friends</h3>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {friends.slice(0, 4).map((friend) => (
                <button
                  key={friend.id}
                  type="button"
                  onClick={() => onOpenChat(friend)}
                  className="group flex min-h-[68px] items-center gap-3 rounded-xl border border-app bg-panel-soft px-3 text-left transition hover:border-primary/40 hover:bg-[var(--app-panel)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:translate-y-px"
                >
                  <span className="relative shrink-0">
                    <Avatar user={friend} fallback={getDisplayName(friend)} size="sm" />
                    {friend.isOnline ? <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[var(--app-panel)] bg-primary" /> : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-app">{getDisplayName(friend)}</span>
                    <span className="block truncate text-xs text-app-muted">{friend.isOnline ? "Online now" : "Open conversation"}</span>
                  </span>
                  <span className="text-xs font-semibold text-primary opacity-0 transition group-hover:opacity-100">Open</span>
                </button>
              ))}
            </div>
          </section>
        ) : null}

        {incomingRequests.length > 0 ? (
          <section className="mt-8">
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-app-muted">Pending requests</h3>
            <div className="mt-3 space-y-2">
              {incomingRequests.slice(0, 3).map((request) => (
                <div key={request.id} className="flex min-h-[62px] items-center gap-3 rounded-xl border border-app bg-panel-soft px-3">
                  <Avatar user={request.sender} fallback={getDisplayName(request.sender, "Friend")} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-app">{getDisplayName(request.sender, "Someone new")}</p>
                    <p className="text-xs text-app-muted">Wants to connect</p>
                  </div>
                  <span className="rounded-lg bg-primary/12 px-2.5 py-1.5 text-xs font-semibold text-primary">Open Friends</span>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col px-6 py-10 sm:px-10 lg:px-14">
      <div className="max-w-xl">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-app-muted">Welcome to ConvoSphere</p>
        <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-app sm:text-4xl">Start your first conversation</h2>
        <p className="mt-3 max-w-md text-sm leading-6 text-app-muted">Add a friend and turn a quiet inbox into a place to come back to.</p>
        <button type="button" onClick={onAddFriend} className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-bg)] active:translate-y-px">
          <UserPlus className="h-4 w-4" /> Add a friend
        </button>
      </div>

      <div className="mt-8 grid gap-3 rounded-xl border border-app bg-panel-soft p-4 sm:grid-cols-[1fr_auto] sm:items-center">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-app-muted">Your ConvoNumber</p>
          <p className="mt-1 truncate font-mono text-base font-semibold text-app">{user.virtualNumber || "Not set yet"}</p>
          <div className="mt-3 flex min-w-0 items-center gap-2 text-xs text-app-muted"><Link2 className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{inviteLink}</span></div>
        </div>
        <div className="flex shrink-0 gap-2"><CopyValue value={user.virtualNumber || user.id} label="ConvoNumber" /><CopyValue value={inviteLink} label="invite link" /></div>
      </div>

      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        {[
          { title: "Find friends", text: "Search by name or ConvoNumber.", Icon: Users2, onClick: onAddFriend },
          { title: "Share a moment", text: "Post something to your circle.", Icon: BookImage, onClick: onOpenMoments },
          { title: "Play a game", text: "Invite a friend to the table.", Icon: Gamepad2, onClick: onOpenGames },
        ].map(({ title, text, Icon, onClick }) => (
          <button key={title} type="button" onClick={onClick} className="group min-h-[132px] rounded-xl border border-app bg-panel-soft p-4 text-left transition hover:border-primary/40 hover:bg-[var(--app-panel)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:translate-y-px">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary/12 text-primary"><Icon className="h-4 w-4" /></span>
            <span className="mt-4 block text-sm font-semibold text-app">{title}</span>
            <span className="mt-1 block text-xs leading-5 text-app-muted">{text}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
