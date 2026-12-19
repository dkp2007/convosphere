import { useAction, useMutation, useQuery } from "../lib/supabaseBackend";
import { api } from "../lib/supabaseApi";

type UseChatBackendArgs = {
  sessionToken: string | null | undefined;
  selectedChatId: string | null;
  editingMessageId?: string | null;
  activeThreadMessageId?: string | null;
  userSearch: string;
  chatMessageSearch: string;
};

export function useChatBackend({
  sessionToken,
  selectedChatId,
  editingMessageId,
  activeThreadMessageId,
  userSearch,
  chatMessageSearch,
}: UseChatBackendArgs) {
  const chats = useQuery(api.chats.list, sessionToken ? { sessionToken } : "skip");
  const chatDetail = useQuery(
    api.chats.listMessages,
    sessionToken && selectedChatId
      ? { sessionToken, chatId: selectedChatId as never, limit: 60 }
      : "skip"
  );
  const messageEditHistory = useQuery(
    api.chats.listMessageEdits,
    sessionToken && (editingMessageId || activeThreadMessageId)
      ? { sessionToken, messageId: (editingMessageId || activeThreadMessageId) as never }
      : "skip"
  );
  const friendBundle = useQuery(api.friends.list, sessionToken ? { sessionToken } : "skip");
  const storyFeed = useQuery(api.stories.list, sessionToken ? { sessionToken } : "skip");
  const starredMessagesQuery = useQuery(
    api.productParity.listStarredMessages,
    sessionToken ? { sessionToken, limit: 40 } : "skip"
  );
  const settings = useQuery(api.settings.get, sessionToken ? { sessionToken } : "skip");
  const mediaUsage = useQuery(api.media.getUsage, sessionToken ? { sessionToken } : "skip");
  const blockedUsers = useQuery(api.blocks.list, sessionToken ? { sessionToken } : "skip");
  const moderationAccess = useQuery(
    api.moderation.getMyAccess,
    sessionToken ? { sessionToken } : "skip"
  );
  const keySecurity = useQuery(
    api.keySecurity.listMyDeviceKeys,
    sessionToken ? { sessionToken } : "skip"
  );
  const contactKeyVerifications = useQuery(
    api.keySecurity.listContactVerifications,
    sessionToken ? { sessionToken } : "skip"
  );
  const liveCall = useQuery(
    api.calls.getActiveCall,
    sessionToken && selectedChatId
      ? { sessionToken, chatId: selectedChatId as never }
      : "skip"
  );
  const incomingCall = useQuery(api.calls.getIncomingCall, sessionToken ? { sessionToken } : "skip");
  const callHistory = useQuery(api.calls.listHistory, sessionToken ? { sessionToken } : "skip");
  const userResults = useQuery(
    api.users.search,
    sessionToken && userSearch.trim() ? { sessionToken, search: userSearch } : "skip"
  );
  const serverMessageSearch = useQuery(
    api.productParity.searchMessages,
    sessionToken && selectedChatId && chatMessageSearch.trim().length >= 2
      ? { sessionToken, chatId: selectedChatId as never, query: chatMessageSearch.trim(), limit: 12 }
      : "skip"
  );

  return {
    queries: {
      chats,
      chatDetail,
      messageEditHistory,
      friendBundle,
      storyFeed,
      starredMessagesQuery,
      settings,
      mediaUsage,
      blockedUsers,
      moderationAccess,
      keySecurity,
      contactKeyVerifications,
      liveCall,
      incomingCall,
      callHistory,
      userResults,
      serverMessageSearch,
    },
    mutations: {
      createDirect: useMutation(api.chats.createDirect),
      createGroup: useMutation(api.chats.createGroup),
      sendMessage: useMutation(api.chats.sendMessage),
      startGame: useMutation(api.chats.startGame),
      markDelivered: useMutation(api.chats.markDelivered),
      markRead: useMutation(api.chats.markRead),
      setTyping: useMutation(api.chats.setTyping),
      reactToMessage: useMutation(api.chats.reactToMessage),
      toggleStarMessage: useMutation(api.productParity.toggleStarMessage),
      editMessage: useMutation(api.chats.editMessage),
      markMediaCached: useMutation(api.chats.markMediaCached),
      voteOnPoll: useMutation(api.chats.voteOnPoll),
      syncMediaRoom: useMutation(api.calls.syncMediaRoom),
      startCall: useMutation(api.calls.startCall),
      answerCall: useMutation(api.calls.answerCall),
      endCall: useMutation(api.calls.endCall),
      sendFriendRequest: useMutation(api.friends.sendRequest),
      acceptFriendRequest: useMutation(api.friends.acceptRequest),
      rejectFriendRequest: useMutation(api.friends.rejectRequest),
      removeFriend: useMutation(api.friends.removeFriend),
      blockUser: useMutation(api.blocks.blockUser),
      unblockUser: useMutation(api.blocks.unblockUser),
      createReport: useMutation(api.reports.create),
      verifyCurrentDevice: useMutation(api.keySecurity.verifyCurrentDevice),
      revokeDeviceKey: useMutation(api.keySecurity.revokeDeviceKey),
      verifyContactKey: useMutation(api.keySecurity.verifyContactKey),
      createStory: useMutation(api.stories.create),
      removeStory: useMutation(api.stories.remove),
      viewStory: useMutation(api.stories.view),
      reactToStory: useMutation(api.stories.react),
      updateSettings: useMutation(api.settings.update),
      updateChatPreferences: useMutation(api.chatPreferences.update),
      savePushSubscription: useMutation(api.users.savePushSubscription),
    },
    actions: {
      translateTextAction: useAction(api.ai.translateText),
      generateSmartRepliesAction: useAction(api.ai.generateSmartReplies),
      enhanceBioAction: useAction(api.ai.enhanceBio),
      moderateMessageAction: useAction(api.ai.moderateMessage),
      summarizeCatchUpAction: useAction(api.ai.summarizeCatchUp),
    },
  };
}
