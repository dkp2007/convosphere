import { useEffect } from "react";
import { getRealtimeSocket } from "../lib/supabaseClient";
import type { UserProfile } from "../lib/appTypes";

export function useRealtimeMessaging({
  sessionToken,
  user,
  selectedChatId,
}: {
  sessionToken: string | null;
  user: UserProfile | null;
  selectedChatId: string | null;
}) {
  useEffect(() => {
    const socket = getRealtimeSocket(sessionToken);
    if (!socket || !user || !sessionToken) return;

    socket.emit("convosphere:identify", {
      sessionToken,
      displayName: user.displayName,
    });

    return () => {
      socket.emit("chat:presence", {
        sessionToken,
        isOnline: false,
        lastSeenAt: Date.now(),
      });
    };
  }, [sessionToken, user]);

  useEffect(() => {
    const socket = getRealtimeSocket(sessionToken);
    if (!socket || !selectedChatId || !sessionToken) return;

    socket.emit("chat:join", { sessionToken, chatId: selectedChatId });
    return () => {
      socket.emit("chat:leave", { sessionToken, chatId: selectedChatId });
    };
  }, [selectedChatId, sessionToken]);
}

export function emitTypingState({
  chatId,
  sessionToken,
  user,
  isTyping,
}: {
  chatId: string | null;
  sessionToken: string | null;
  user: UserProfile | null;
  isTyping: boolean;
}) {
  const socket = getRealtimeSocket(sessionToken);
  if (!socket || !chatId || !user || !sessionToken) return;
  socket.emit("chat:typing", {
    sessionToken,
    chatId,
    displayName: user.displayName,
    isTyping,
  });
}
