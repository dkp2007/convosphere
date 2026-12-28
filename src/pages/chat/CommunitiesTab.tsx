import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { useMutation, useQuery } from "../../lib/supabaseBackend";
import toast from "react-hot-toast";
import { Check, Megaphone, Plus, Radio, Send, Users2, X } from "lucide-react";
import { api } from "../../lib/supabaseApi";
import type { UserProfile } from "../../lib/appTypes";
import { cn } from "../../utils/cn";
import { getDisplayName } from "../../utils/users";

type HubCommunity = {
  id: string;
  name: string;
  description: string;
  ownerId: string;
  memberCount: number;
  channelCount: number;
  updatedAt: number;
};

type HubChannel = {
  id: string;
  communityId: string | null;
  ownerId: string;
  name: string;
  description: string;
  kind: "announcement" | "discussion";
  lastPostPreview: string;
  lastPostAt: number;
  followerCount: number;
  role: "owner" | "admin" | "member";
  posts: Array<{
    id: string;
    content: string;
    attachmentUrl: string;
    createdAt: number;
    author: UserProfile | null;
  }>;
};

type HubBroadcastList = {
  id: string;
  name: string;
  memberCount: number;
  lastSentAt: number | null;
  updatedAt: number;
  members: UserProfile[];
};

type ProductHub = {
  communities: HubCommunity[];
  channels: HubChannel[];
  broadcastLists: HubBroadcastList[];
};

type CommunitiesTabProps = {
  sessionToken: string;
  friends: UserProfile[];
  onOpenChat?: (chatId: string) => void;
};

type HubMode = "community" | "channel" | "broadcast";

type HubItem = {
  id: string;
  kind: "Group" | "Channel" | "List";
  title: string;
  meta: string;
  preview: string;
  time: number;
};

const modeOptions = [
  { id: "community", label: "Group", icon: Users2 },
  { id: "channel", label: "Channel", icon: Radio },
  { id: "broadcast", label: "List", icon: Megaphone },
] as const;

function formatTime(timestamp?: number | null) {
  if (!timestamp) return "Never";
  return new Date(timestamp).toLocaleString();
}

export default function CommunitiesTab({ sessionToken, friends }: CommunitiesTabProps) {
  const hub = (useQuery(api.productParity.listHub, { sessionToken }) ?? {
    communities: [],
    channels: [],
    broadcastLists: [],
  }) as ProductHub;
  const createCommunity = useMutation(api.productParity.createCommunity);
  const createChannel = useMutation(api.productParity.createChannel);
  const postChannelUpdate = useMutation(api.productParity.postChannelUpdate);
  const createBroadcastList = useMutation(api.productParity.createBroadcastList);
  const sendBroadcast = useMutation(api.productParity.sendBroadcast);

  const [mode, setMode] = useState<HubMode>("community");
  const [communityName, setCommunityName] = useState("");
  const [communityDescription, setCommunityDescription] = useState("");
  const [communityMemberIds, setCommunityMemberIds] = useState<string[]>([]);
  const [channelName, setChannelName] = useState("");
  const [channelDescription, setChannelDescription] = useState("");
  const [channelKind, setChannelKind] = useState<"announcement" | "discussion">("announcement");
  const [selectedCommunityId, setSelectedCommunityId] = useState("");
  const [selectedChannelId, setSelectedChannelId] = useState("");
  const [channelUpdate, setChannelUpdate] = useState("");
  const [broadcastName, setBroadcastName] = useState("");
  const [broadcastMemberIds, setBroadcastMemberIds] = useState<string[]>([]);
  const [selectedBroadcastId, setSelectedBroadcastId] = useState("");
  const [broadcastMessage, setBroadcastMessage] = useState("");
  const [isComposerOpen, setIsComposerOpen] = useState(false);

  const communityLookup = useMemo(
    () => new Map(hub.communities.map((community) => [community.id, community.name])),
    [hub.communities]
  );

  const hubItems = useMemo<HubItem[]>(
    () =>
      [
        ...hub.communities.map((community) => ({
          id: community.id,
          kind: "Group" as const,
          title: community.name,
          meta: `${community.memberCount} members / ${community.channelCount} channels`,
          preview: community.description || "Group",
          time: community.updatedAt,
        })),
        ...hub.channels.map((channel) => ({
          id: channel.id,
          kind: "Channel" as const,
          title: channel.name,
          meta: `${channel.followerCount} followers`,
          preview:
            channel.lastPostPreview ||
            channel.description ||
            communityLookup.get(channel.communityId ?? "") ||
            channel.kind,
          time: channel.lastPostAt,
        })),
        ...hub.broadcastLists.map((list) => ({
          id: list.id,
          kind: "List" as const,
          title: list.name,
          meta: `${list.memberCount} recipients`,
          preview: `Last sent ${formatTime(list.lastSentAt)}`,
          time: list.lastSentAt ?? list.updatedAt,
        })),
      ].sort((a, b) => b.time - a.time),
    [communityLookup, hub.broadcastLists, hub.channels, hub.communities]
  );

  const selectedChannel = useMemo(
    () => hub.channels.find((channel) => channel.id === selectedChannelId) ?? hub.channels[0] ?? null,
    [hub.channels, selectedChannelId]
  );
  const selectedBroadcast = useMemo(
    () =>
      hub.broadcastLists.find((list) => list.id === selectedBroadcastId) ??
      hub.broadcastLists[0] ??
      null,
    [hub.broadcastLists, selectedBroadcastId]
  );

  const visibleFriends = friends.slice(0, 8);
  const toggleId = (ids: string[], id: string) =>
    ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id];

  const renderFriendChips = (
    selectedIds: string[],
    setSelectedIds: Dispatch<SetStateAction<string[]>>
  ) =>
    friends.length > 0 ? (
      <div className="mt-2 flex flex-wrap gap-2">
        {visibleFriends.map((friend) => {
          const selected = selectedIds.includes(friend.id);
          return (
            <button
              key={friend.id}
              type="button"
              onClick={() => setSelectedIds((ids) => toggleId(ids, friend.id))}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition",
                selected
                  ? "border-[var(--app-cyan)] bg-[var(--app-cyan)]/10 text-[var(--app-cyan)]"
                  : "border-app bg-panel-soft text-app-muted hover:text-app"
              )}
            >
              {selected ? <Check className="h-3 w-3" /> : null}
              {getDisplayName(friend)}
            </button>
          );
        })}
        {friends.length > visibleFriends.length ? (
          <span className="inline-flex items-center border border-app bg-panel-soft px-2.5 py-1 text-xs text-app-muted">
            +{friends.length - visibleFriends.length}
          </span>
        ) : null}
      </div>
    ) : (
      <p className="mt-2 text-xs text-app-muted">Add friends first.</p>
    );

  const handleCreateCommunity = async () => {
    if (!communityName.trim()) {
      toast.error("Add a group name.");
      return;
    }
    try {
      await createCommunity({
        sessionToken,
        name: communityName.trim(),
        description: communityDescription.trim() || undefined,
        memberIds: communityMemberIds as never,
      });
      setCommunityName("");
      setCommunityDescription("");
      setCommunityMemberIds([]);
      setIsComposerOpen(false);
      toast.success("Group created.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create group.");
    }
  };

  const handleCreateChannel = async () => {
    if (!channelName.trim()) {
      toast.error("Add a channel name.");
      return;
    }
    try {
      await createChannel({
        sessionToken,
        communityId: selectedCommunityId ? (selectedCommunityId as never) : undefined,
        name: channelName.trim(),
        description: channelDescription.trim() || undefined,
        kind: channelKind,
      });
      setChannelName("");
      setChannelDescription("");
      setIsComposerOpen(false);
      toast.success("Channel created.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create channel.");
    }
  };

  const handlePostChannelUpdate = async () => {
    if (!selectedChannel || !channelUpdate.trim()) return;
    try {
      await postChannelUpdate({
        sessionToken,
        channelId: selectedChannel.id as never,
        content: channelUpdate.trim(),
      });
      setChannelUpdate("");
      toast.success("Posted.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not post update.");
    }
  };

  const handleCreateBroadcastList = async () => {
    if (!broadcastName.trim()) {
      toast.error("Add a list name.");
      return;
    }
    try {
      await createBroadcastList({
        sessionToken,
        name: broadcastName.trim(),
        memberIds: broadcastMemberIds as never,
      });
      setBroadcastName("");
      setBroadcastMemberIds([]);
      setIsComposerOpen(false);
      toast.success("List saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create list.");
    }
  };

  const handleSendBroadcast = async () => {
    if (!selectedBroadcast || !broadcastMessage.trim()) return;
    try {
      const result = await sendBroadcast({
        sessionToken,
        listId: selectedBroadcast.id as never,
        content: broadcastMessage.trim(),
      });
      setBroadcastMessage("");
      toast.success(`Sent to ${result.delivered}.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send broadcast.");
    }
  };

  const handleSelectHubItem = (item: HubItem) => {
    if (item.kind === "Group") {
      setSelectedCommunityId(item.id);
      setMode("channel");
      return;
    }
    if (item.kind === "Channel") {
      setSelectedChannelId(item.id);
      setMode("channel");
      return;
    }
    setSelectedBroadcastId(item.id);
    setMode("broadcast");
  };

  const isHubItemActive = (item: HubItem) => {
    if (item.kind === "Group") return mode === "channel" && selectedCommunityId === item.id;
    if (item.kind === "Channel") return selectedChannel?.id === item.id;
    return selectedBroadcast?.id === item.id;
  };

  return (
    <section className="messenger-surface bg-panel-soft p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--app-accent)] text-primary-foreground sm:inline-flex">
            <Users2 className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold text-app">Groups</h3>
            <p className="truncate text-xs text-app-muted">
              {hub.communities.length} groups / {hub.channels.length} channels / {hub.broadcastLists.length} lists
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex gap-1 border border-app bg-[var(--app-panel)] p-1">
            {modeOptions.map((option) => {
              const Icon = option.icon;
              const active = mode === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setMode(option.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition",
                    active
                      ? "bg-[var(--app-accent)] text-primary-foreground"
                      : "text-app-muted hover:bg-panel-soft hover:text-app"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {option.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setIsComposerOpen((open) => !open)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--app-accent)] text-primary-foreground transition hover:brightness-110"
            aria-label={isComposerOpen ? "Close group tools" : "Create group item"}
            title={isComposerOpen ? "Close" : "Create"}
          >
            {isComposerOpen ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <div
        className={cn(
          "mt-3 grid gap-3",
          isComposerOpen
            ? "xl:grid-cols-[minmax(220px,0.85fr)_minmax(260px,1fr)] 2xl:grid-cols-[minmax(230px,0.85fr)_minmax(260px,1fr)_minmax(250px,0.95fr)]"
            : "xl:grid-cols-[minmax(280px,1fr)_minmax(260px,0.75fr)]"
        )}
      >
        {isComposerOpen ? (
        <div className="messenger-surface bg-[var(--app-panel)] p-3">
          {mode === "community" ? (
            <>
              <div className="flex items-center gap-2 text-xs font-semibold text-app">
                <Users2 className="h-4 w-4" />
                New group
              </div>
              <input
                value={communityName}
                onChange={(event) => setCommunityName(event.target.value)}
                placeholder="Name"
                className="mt-3 w-full border border-app bg-panel-soft px-3 py-2 text-sm text-app outline-none"
              />
              <textarea
                value={communityDescription}
                onChange={(event) => setCommunityDescription(event.target.value)}
                placeholder="About"
                rows={2}
                className="mt-2 w-full resize-none border border-app bg-panel-soft px-3 py-2 text-sm text-app outline-none"
              />
              {renderFriendChips(communityMemberIds, setCommunityMemberIds)}
              <button
                type="button"
                onClick={() => void handleCreateCommunity()}
                disabled={!communityName.trim()}
                className="mt-3 inline-flex w-full items-center justify-center rounded-full bg-[var(--app-accent)] px-4 py-2 text-sm font-semibold text-primary-foreground transition disabled:opacity-50"
              >
                Create
              </button>
            </>
          ) : null}

          {mode === "channel" ? (
            <>
              <div className="flex items-center gap-2 text-xs font-semibold text-app">
                <Radio className="h-4 w-4" />
                New channel
              </div>
              <input
                value={channelName}
                onChange={(event) => setChannelName(event.target.value)}
                placeholder="Name"
                className="mt-3 w-full border border-app bg-panel-soft px-3 py-2 text-sm text-app outline-none"
              />
              <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
                <select
                  value={selectedCommunityId}
                  onChange={(event) => setSelectedCommunityId(event.target.value)}
                  className="w-full border border-app bg-panel-soft px-3 py-2 text-sm text-app outline-none"
                >
                  <option value="">Standalone</option>
                  {hub.communities.map((community) => (
                    <option key={community.id} value={community.id}>
                      {community.name}
                    </option>
                  ))}
                </select>
                <select
                  value={channelKind}
                  onChange={(event) => setChannelKind(event.target.value as "announcement" | "discussion")}
                  className="w-full border border-app bg-panel-soft px-3 py-2 text-sm text-app outline-none"
                >
                  <option value="announcement">Announcement</option>
                  <option value="discussion">Discussion</option>
                </select>
              </div>
              <textarea
                value={channelDescription}
                onChange={(event) => setChannelDescription(event.target.value)}
                placeholder="About"
                rows={2}
                className="mt-2 w-full resize-none border border-app bg-panel-soft px-3 py-2 text-sm text-app outline-none"
              />
              <button
                type="button"
                onClick={() => void handleCreateChannel()}
                disabled={!channelName.trim()}
                className="mt-3 inline-flex w-full items-center justify-center rounded-full bg-[var(--app-cyan)] px-4 py-2 text-sm font-semibold text-primary-foreground transition disabled:opacity-50"
              >
                Create
              </button>
            </>
          ) : null}

          {mode === "broadcast" ? (
            <>
              <div className="flex items-center gap-2 text-xs font-semibold text-app">
                <Megaphone className="h-4 w-4" />
                New list
              </div>
              <input
                value={broadcastName}
                onChange={(event) => setBroadcastName(event.target.value)}
                placeholder="Name"
                className="mt-3 w-full border border-app bg-panel-soft px-3 py-2 text-sm text-app outline-none"
              />
              {renderFriendChips(broadcastMemberIds, setBroadcastMemberIds)}
              <button
                type="button"
                onClick={() => void handleCreateBroadcastList()}
                disabled={!broadcastName.trim()}
                className="mt-3 inline-flex w-full items-center justify-center rounded-full border border-app bg-panel-soft px-4 py-2 text-sm font-semibold text-app transition hover:bg-[var(--app-panel)] disabled:opacity-50"
              >
                Save
              </button>
            </>
          ) : null}
        </div>
        ) : null}

        <div className="messenger-surface bg-[var(--app-panel)] p-3">
          <div className="grid gap-2">
            {hubItems.length === 0 ? (
              <p className="border border-dashed border-app bg-panel-soft p-4 text-center text-sm text-app-muted">
                Nothing yet.
              </p>
            ) : (
              hubItems.slice(0, 9).map((item) => (
                <button
                  key={`${item.kind}-${item.id}`}
                  type="button"
                  onClick={() => handleSelectHubItem(item)}
                  className={cn(
                    "messenger-row border p-3 text-left transition",
                    isHubItemActive(item)
                      ? "border-[var(--app-cyan)] bg-[var(--app-cyan)]/10"
                      : "border-app bg-panel-soft hover:bg-[var(--app-panel)]"
                  )}
                >
                  <div className="flex min-w-0 items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-app">{item.title}</p>
                      <p className="mt-0.5 truncate text-xs text-app-muted">{item.preview}</p>
                    </div>
                    <span className="shrink-0 border border-app bg-[var(--app-panel)] px-2 py-0.5 text-[10px] font-semibold text-app-muted">
                      {item.kind}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-app-muted">{item.meta}</p>
                </button>
              ))
            )}
          </div>
        </div>

        <div
          className={cn(
            "grid gap-3 md:grid-cols-2 2xl:grid-cols-1",
            isComposerOpen ? "xl:col-span-2 2xl:col-span-1" : "xl:col-span-1"
          )}
        >
          <div className="messenger-surface bg-[var(--app-panel)] p-3">
            <div className="flex min-w-0 items-center gap-2 text-xs font-semibold text-app">
              <Radio className="h-4 w-4 shrink-0" />
              <span className="truncate">{selectedChannel?.name ?? "Pick channel"}</span>
            </div>
            <textarea
              value={channelUpdate}
              onChange={(event) => setChannelUpdate(event.target.value)}
              placeholder={selectedChannel ? "Update" : "Pick a channel"}
              rows={2}
              disabled={!selectedChannel}
              className="mt-3 w-full resize-none border border-app bg-panel-soft px-3 py-2 text-sm text-app outline-none disabled:opacity-50"
            />
            <button
              type="button"
              onClick={() => void handlePostChannelUpdate()}
              disabled={!selectedChannel || !channelUpdate.trim()}
              className="mt-2 inline-flex items-center gap-2 rounded-full bg-[var(--app-cyan)] px-3 py-1.5 text-xs font-semibold text-primary-foreground transition disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              Post
            </button>
            {selectedChannel?.posts[0] ? (
              <p className="mt-2 line-clamp-2 text-xs text-app-muted">
                {selectedChannel.posts[0].content} / {formatTime(selectedChannel.posts[0].createdAt)}
              </p>
            ) : null}
          </div>

          <div className="messenger-surface bg-[var(--app-panel)] p-3">
            <div className="flex min-w-0 items-center gap-2 text-xs font-semibold text-app">
              <Megaphone className="h-4 w-4 shrink-0" />
              <span className="truncate">{selectedBroadcast?.name ?? "Pick list"}</span>
            </div>
            <p className="mt-1 text-xs text-app-muted">
              {selectedBroadcast ? `${selectedBroadcast.memberCount} recipients` : "Create a list first."}
            </p>
            <textarea
              value={broadcastMessage}
              onChange={(event) => setBroadcastMessage(event.target.value)}
              placeholder={selectedBroadcast ? "Message" : "Pick a list"}
              rows={2}
              disabled={!selectedBroadcast}
              className="mt-2 w-full resize-none border border-app bg-panel-soft px-3 py-2 text-sm text-app outline-none disabled:opacity-50"
            />
            <button
              type="button"
              onClick={() => void handleSendBroadcast()}
              disabled={!selectedBroadcast || !broadcastMessage.trim()}
              className="mt-2 inline-flex items-center gap-2 rounded-full bg-[var(--app-accent)] px-3 py-1.5 text-xs font-semibold text-primary-foreground transition disabled:opacity-50"
            >
              <Megaphone className="h-3.5 w-3.5" />
              Send
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
