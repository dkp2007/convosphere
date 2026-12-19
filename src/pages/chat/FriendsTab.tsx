import type { Dispatch, ReactNode, SetStateAction } from "react";
import { formatDistanceToNowStrict } from "date-fns";
import {
  ArrowLeft,
  Ban,
  Check,
  Flag,
  MessageSquareText,
  Plus,
  Search,
  UserMinus2,
  UserPlus2,
  Users2,
  X,
} from "lucide-react";
import Avatar from "../../components/Avatar";
import type { UserProfile } from "../../lib/appTypes";
import { cn } from "../../utils/cn";
import { getDisplayName } from "../../utils/users";
import type { FriendRequestRecord, SearchUser } from "./chatTypes";

type MaybePromise<T = void> = T | Promise<T>;

type FriendsTabProps = {
  user: UserProfile;
  friends: UserProfile[];
  filteredFriends: UserProfile[];
  selectedFriend: UserProfile | null;
  friendSearch: string;
  userSearch: string;
  groupName: string;
  groupTargets: string[];
  availableUsers: SearchUser[];
  incomingRequests: FriendRequestRecord[];
  outgoingRequests: FriendRequestRecord[];
  isMobileAddFriendOpen: boolean;
  onFriendSearchChange: (value: string) => void;
  onUserSearchChange: (value: string) => void;
  onGroupNameChange: (value: string) => void;
  onGroupTargetsChange: Dispatch<SetStateAction<string[]>>;
  onSelectedFriendChange: (friendId: string | null) => void;
  onMobileAddFriendOpenChange: (open: boolean) => void;
  onCreateDirect: (targetUserId: string) => MaybePromise;
  onCreateGroup: () => MaybePromise;
  onSendFriendRequest: (targetUserId: string) => MaybePromise;
  onAcceptFriendRequest: (requestId: string) => MaybePromise;
  onRejectFriendRequest: (requestId: string) => MaybePromise;
  onRemoveFriend: (friendId: string) => MaybePromise;
  onBlockUser: (friend: UserProfile) => MaybePromise;
  onReportUser: (friend: UserProfile) => void;
  groupsPanel?: ReactNode;
};

export default function FriendsTab({
  user,
  friends,
  filteredFriends,
  selectedFriend,
  friendSearch,
  userSearch,
  groupName,
  groupTargets,
  availableUsers,
  incomingRequests,
  outgoingRequests,
  isMobileAddFriendOpen,
  onFriendSearchChange,
  onUserSearchChange,
  onGroupNameChange,
  onGroupTargetsChange,
  onSelectedFriendChange,
  onMobileAddFriendOpenChange,
  onCreateDirect,
  onCreateGroup,
  onSendFriendRequest,
  onAcceptFriendRequest,
  onRejectFriendRequest,
  onRemoveFriend,
  onBlockUser,
  onReportUser,
  groupsPanel,
}: FriendsTabProps) {
  const isSearchingFriends = friendSearch.trim().length > 0;
  const requestItems = [
    ...incomingRequests.map((request) => ({
      request,
      counterpart: request.sender,
      label: "Incoming",
      incoming: true,
    })),
    ...outgoingRequests.map((request) => ({
      request,
      counterpart: request.receiver,
      label: "Pending",
      incoming: false,
    })),
  ];

  const renderRequestsPanel = () => (
    <div className="messenger-surface self-start bg-panel-soft p-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-semibold text-app">Requests</h3>
        <span className="border border-app bg-[var(--app-panel)] px-2.5 py-1 text-xs font-semibold text-app-muted">
          {requestItems.length}
        </span>
      </div>
      <div className="mt-3 grid gap-2">
        {requestItems.length === 0 ? (
          <p className="border border-dashed border-app bg-[var(--app-panel)] p-3 text-center text-sm text-app-muted">
            No requests.
          </p>
        ) : (
          requestItems.map((item) => (
            <div
              key={`${item.label}-${item.request.id}`}
              className="flex items-center gap-3 border border-app bg-[var(--app-panel)] p-2.5"
            >
              <Avatar user={item.counterpart || undefined} fallback={getDisplayName(item.counterpart, "U")} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-2">
                  <p className="truncate text-sm font-semibold text-app">{getDisplayName(item.counterpart)}</p>
                  <span className="shrink-0 border border-app bg-panel-soft px-2 py-0.5 text-[10px] font-semibold text-app-muted">
                    {item.label}
                  </span>
                </div>
                <p className="truncate text-xs text-app-muted">
                  {formatDistanceToNowStrict(item.request.createdAt, { addSuffix: true })}
                </p>
              </div>
              {item.incoming ? (
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void onAcceptFriendRequest(item.request.id)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--app-accent)] text-white"
                    aria-label="Accept request"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void onRejectFriendRequest(item.request.id)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-app bg-panel-soft text-app-muted hover:text-app"
                    aria-label="Decline request"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : null}
            </div>
          ))
        )}
      </div>
    </div>
  );

  const renderFindPeoplePanel = (closeAfterCreateDirect = false) => (
    <div className="messenger-surface bg-panel-soft p-3">
      <h3 className="text-base font-semibold text-app">Find people</h3>
      <div className="input-shell mt-3 flex items-center gap-3 border border-app bg-[var(--app-panel)] px-3 py-2.5">
        <Search className="h-4 w-4 text-app-muted" />
        <input
          value={userSearch}
          onChange={(event) => onUserSearchChange(event.target.value)}
          placeholder="Name, email, or ConvoNumber"
          className="w-full bg-transparent text-sm text-app outline-none placeholder:text-app-muted"
        />
      </div>
      <div className="mt-3 grid gap-2">
        {!userSearch.trim() ? (
          <p className="py-2 text-center text-sm text-app-muted">Search to add someone.</p>
        ) : availableUsers.length === 0 ? (
          <p className="py-2 text-center text-sm text-app-muted">No matches.</p>
        ) : (
          availableUsers.map((candidate) => (
            <div key={candidate.id} className="border border-app bg-[var(--app-panel)] p-3">
              <div className="flex items-start gap-3">
                <Avatar user={candidate} fallback={getDisplayName(candidate)} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-semibold text-app">{getDisplayName(candidate)}</p>
                    {candidate.id === user.id ? (
                      <span className="border border-[rgba(10,160,255,0.24)] bg-[rgba(10,160,255,0.12)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-cyan-500">
                        You
                      </span>
                    ) : null}
                  </div>
                  <p className="truncate text-sm text-app-muted">{candidate.email}</p>
                  <p className="mt-1 text-xs text-app-muted opacity-80">#{candidate.virtualNumber}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {candidate.id === user.id ? (
                  <button
                    type="button"
                    disabled
                    className="inline-flex cursor-default items-center gap-2 rounded-full bg-panel-soft px-4 py-2 text-sm text-app-muted opacity-80"
                  >
                    <MessageSquareText className="h-4 w-4" />
                    Your ConvoNumber
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        if (closeAfterCreateDirect) {
                          onMobileAddFriendOpenChange(false);
                        }
                        void onCreateDirect(candidate.id);
                      }}
                      className="button-accent inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold"
                    >
                      <MessageSquareText className="h-4 w-4" />
                      Chat
                    </button>
                    {!candidate.isFriend && (
                      <button
                        type="button"
                        onClick={() => void onSendFriendRequest(candidate.id)}
                        className="inline-flex items-center gap-2 rounded-full border border-app bg-panel-soft px-4 py-2 text-sm text-app transition hover:bg-[var(--app-panel)]"
                      >
                        <UserPlus2 className="h-4 w-4" />
                        Add friend
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );

  return (
    <section className="convo-friends-view flex h-full min-h-0 flex-col overflow-hidden bg-app xl:grid xl:grid-cols-[390px_minmax(0,1fr)]">
      <aside
        className={cn(
          "messenger-surface flex min-h-[320px] shrink-0 flex-col border-b-0 border-l-0 border-t-0 bg-panel-strong xl:min-h-0 xl:border-r xl:border-app",
          selectedFriend ? "hidden xl:flex" : "flex flex-1"
        )}
      >
        <header className="flex h-[66px] shrink-0 items-center justify-between gap-3 border-b border-app px-5">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-xl font-semibold text-app">Contacts</h2>
            <div className="border border-app bg-[var(--app-panel)]/[0.03] px-3 py-1 text-[10px] uppercase tracking-[0.16em] text-app-muted sm:text-xs">
              {friends.length} total
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-2 border border-app bg-panel-soft px-3 py-1.5 font-mono text-xs text-app-muted shadow-sm sm:flex">
              Your # {user.virtualNumber}
            </div>
            <button
              type="button"
              aria-label="Add friend"
              onClick={() => onMobileAddFriendOpenChange(true)}
              className="flex h-9 w-9 items-center justify-center gap-2 rounded-full bg-[var(--app-accent)] text-xs font-bold text-white shadow-md transition hover:brightness-110 sm:h-8 sm:w-auto sm:px-3 xl:hidden"
            >
              <UserPlus2 className="h-4 w-4" />
              <span className="hidden sm:inline">Add</span>
            </button>
          </div>
        </header>

        <div className="shrink-0 px-4 pt-4 sm:hidden">
          <div className="flex items-center justify-between border border-app bg-panel-soft px-4 py-2.5 shadow-sm">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-app-muted">Your ConvoNumber</span>
            <span className="font-mono text-sm font-bold tracking-widest text-app">{user.virtualNumber}</span>
          </div>
        </div>

        <div className="shrink-0 px-4 py-3">
          <div className="input-shell flex h-11 items-center gap-3 border border-app bg-panel-soft px-4 transition focus-within:bg-[var(--app-panel)] focus-within:ring-1 focus-within:ring-app">
            <Search className="h-4 w-4 text-app-muted" />
            <input
              value={friendSearch}
              onChange={(event) => onFriendSearchChange(event.target.value)}
              placeholder="Search your list by name..."
              className="w-full bg-transparent text-sm text-app outline-none placeholder:text-app-muted"
            />
          </div>
        </div>

        <div className="no-scrollbar flex-1 overflow-y-auto pb-24 lg:pb-0">
          {filteredFriends.map((friend) => (
            <button
              key={friend.id}
              type="button"
              onClick={() => onSelectedFriendChange(friend.id)}
              className={cn(
                "messenger-row flex w-full items-center gap-3.5 px-4 py-3 text-left transition",
                selectedFriend?.id === friend.id ? "messenger-row-active bg-panel-soft/80" : ""
              )}
            >
              <Avatar user={friend} fallback={getDisplayName(friend)} size="md" />
              <div className="flex min-w-0 flex-1 flex-col border-b border-app pb-3 pt-1">
                <div className="flex items-center justify-between gap-3">
                  <span className="truncate font-medium text-app">{getDisplayName(friend)}</span>
                  <span className={friend.isOnline ? "text-[11px] font-semibold text-emerald-500" : "text-[11px] text-app-muted"}>
                    {friend.isOnline ? "Online" : "Offline"}
                  </span>
                </div>
                <span className="mt-0.5 truncate text-[13px] text-app-muted">
                  {friend.bio || friend.statusMessage || "Part of your circle"}
                </span>
                <span className="mt-1 text-[11px] uppercase tracking-[0.18em] text-app-muted opacity-80">
                  ConvoNumber {friend.virtualNumber}
                </span>
              </div>
            </button>
          ))}

          {filteredFriends.length === 0 && (
            <div className="px-5 py-6 text-center text-[13px] text-app-muted">
              {isSearchingFriends ? "No friends match that search yet." : "No friends yet. Add someone to start."}
            </div>
          )}
        </div>
      </aside>

      <main
        className={cn(
          "relative flex min-h-0 flex-col bg-app",
          selectedFriend ? "fixed inset-x-0 bottom-0 top-0 z-30 flex-1 md:static xl:flex" : "hidden flex-1 xl:flex"
        )}
      >
        {selectedFriend ? (
          <>
            <header className="safe-top flex h-[60px] shrink-0 items-center gap-2 border-b border-app bg-panel-strong px-4">
              <button
                type="button"
                onClick={() => onSelectedFriendChange(null)}
                className="mr-2 rounded-full p-2 text-app-muted hover:bg-panel-soft xl:hidden"
                aria-label="Back to friends"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <Avatar user={selectedFriend} fallback={getDisplayName(selectedFriend)} size="sm" />
              <div className="ml-1 flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium text-app">{getDisplayName(selectedFriend)}</span>
                <span className="truncate text-xs text-app-muted">
                  {selectedFriend.isOnline ? "Available now" : "Part of your ConvoSphere"}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => void onCreateDirect(selectedFriend.id)}
                  className="rounded-full p-2.5 text-[var(--app-accent)] transition hover:bg-[rgb(var(--app-accent-rgb)/0.1)]"
                  aria-label="Message"
                >
                  <MessageSquareText className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => onReportUser(selectedFriend)}
                  className="rounded-full p-2.5 text-app-muted transition hover:bg-[rgb(var(--app-accent-rgb)/0.1)] hover:text-[var(--app-accent)]"
                  aria-label="Report"
                >
                  <Flag className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => void onBlockUser(selectedFriend)}
                  className="rounded-full p-2.5 text-app-muted transition hover:bg-[rgb(var(--app-accent-rgb)/0.1)] hover:text-[var(--app-accent)]"
                  aria-label="Block"
                >
                  <Ban className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => void onRemoveFriend(selectedFriend.id)}
                  className="rounded-full p-2.5 text-app-muted transition hover:bg-[rgb(var(--app-accent-rgb)/0.1)] hover:text-[var(--app-accent)]"
                  aria-label="Remove"
                >
                  <UserMinus2 className="h-5 w-5" />
                </button>
              </div>
            </header>

            <div className="no-scrollbar flex-1 overflow-y-auto px-4 pb-24 pt-4 lg:p-4">
              <div className="grid gap-5 xl:grid-cols-[1.05fr_0.95fr]">
                <div className="space-y-5">
                  <div className="border border-app bg-panel-soft p-4">
                    <div className="flex items-start gap-4">
                      <Avatar user={selectedFriend} fallback={getDisplayName(selectedFriend)} size="lg" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs uppercase tracking-[0.24em] text-app-muted">Friend Profile</p>
                        <h3 className="mt-2 text-2xl font-semibold text-app">{getDisplayName(selectedFriend)}</h3>
                        <p className="mt-2 text-sm leading-6 text-app-muted">
                          {selectedFriend.bio || selectedFriend.statusMessage || "No about text yet."}
                        </p>
                      </div>
                    </div>
                    <div className="mt-5 grid gap-3 md:grid-cols-2">
                      <div className="border border-app bg-[var(--app-panel)] px-4 py-3">
                        <p className="text-xs uppercase tracking-[0.22em] text-app-muted">ConvoNumber</p>
                        <p className="mt-2 font-mono text-base font-semibold text-app">{selectedFriend.virtualNumber}</p>
                      </div>
                      <div className="border border-app bg-[var(--app-panel)] px-4 py-3">
                        <p className="text-xs uppercase tracking-[0.22em] text-app-muted">Email</p>
                        <p className="mt-2 truncate text-base font-semibold text-app">{selectedFriend.email}</p>
                      </div>
                    </div>
                    <div className="mt-5 flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => onReportUser(selectedFriend)}
                        className="inline-flex items-center gap-2 rounded-full border border-app bg-panel-soft px-4 py-2 text-sm font-medium text-app transition hover:bg-[var(--app-panel)]"
                      >
                        <Flag className="h-4 w-4" />
                        Report account
                      </button>
                      <button
                        type="button"
                        onClick={() => void onBlockUser(selectedFriend)}
                        className="inline-flex items-center gap-2 rounded-full bg-[var(--app-accent)] px-4 py-2 text-sm font-medium text-white transition hover:brightness-110"
                      >
                        <Ban className="h-4 w-4" />
                        Block contact
                      </button>
                    </div>
                  </div>

                  <div className="border border-app bg-panel-soft p-4">
                    <h3 className="text-base font-semibold text-app">Create group</h3>
                    <input
                      value={groupName}
                      onChange={(event) => onGroupNameChange(event.target.value)}
                      placeholder="Group name"
                      className="input-shell mt-3 w-full border border-app bg-[var(--app-panel)] px-3 py-2.5 text-sm text-app outline-none placeholder:text-app-muted"
                    />
                    <div className="no-scrollbar mt-3 grid max-h-44 gap-2 overflow-y-auto pr-1">
                      {friends.map((friend) => {
                        const selected = groupTargets.includes(friend.id);
                        return (
                          <button
                            key={friend.id}
                            type="button"
                            onClick={() =>
                              onGroupTargetsChange((current) =>
                                current.includes(friend.id)
                                  ? current.filter((id) => id !== friend.id)
                                  : [...current, friend.id]
                              )
                            }
                            className={cn(
                              "flex items-center justify-between border px-4 py-3 text-sm transition",
                              selected
                                ? "border-[color:var(--app-cyan)] bg-[color:var(--app-cyan-soft)] text-white"
                                : "border-app bg-[var(--app-panel)] text-app"
                            )}
                          >
                            <span>{getDisplayName(friend)}</span>
                            {selected ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={() => void onCreateGroup()}
                      className="button-accent mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-semibold"
                    >
                      <Users2 className="h-4 w-4" />
                      Launch group
                    </button>
                  </div>
                </div>

                <div className="space-y-5">
                  {renderFindPeoplePanel()}
                  {groupsPanel}
                  {renderRequestsPanel()}
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="no-scrollbar flex h-full flex-1 overflow-y-auto p-4">
            <div className="mx-auto grid w-full max-w-6xl gap-4 xl:grid-cols-[minmax(0,1fr)_310px]">
              <div className="space-y-4">
                {renderFindPeoplePanel()}
                {groupsPanel}
              </div>
              {renderRequestsPanel()}
            </div>
          </div>
        )}
      </main>

      {isMobileAddFriendOpen && (
        <div className="fade-slide-enter fixed inset-0 z-[100] flex flex-col bg-app xl:hidden">
          <header className="safe-top flex h-[60px] shrink-0 items-center gap-3 border-b border-app bg-panel-strong px-4">
            <button
              type="button"
              onClick={() => onMobileAddFriendOpenChange(false)}
              className="rounded-full p-2 text-app-muted hover:bg-panel-soft"
              aria-label="Back"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <h2 className="font-display text-lg font-semibold text-app">Find People & Requests</h2>
          </header>
          <div className="no-scrollbar flex-1 space-y-4 overflow-y-auto px-4 pb-24 pt-4">
            {renderFindPeoplePanel(true)}
            {renderRequestsPanel()}
          </div>
        </div>
      )}
    </section>
  );
}
