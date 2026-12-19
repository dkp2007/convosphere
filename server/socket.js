import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { createClient } from "@supabase/supabase-js";
import { Server } from "socket.io";

const port = Number(process.env.PORT ?? process.env.SOCKET_IO_PORT ?? 8787);
const defaultAllowedOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "https://convosphere2026.netlify.app",
];
const allowedOrigins = (process.env.CORS_ORIGIN ?? process.env.CONVOSPHERE_ALLOWED_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const corsOrigins = allowedOrigins.length ? allowedOrigins : defaultAllowedOrigins;
const supabaseUrl = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? "";
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const supabase =
  supabaseUrl && serviceRoleKey
    ? createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } })
    : null;

function tokenHash(token) {
  return createHash("sha256").update(token).digest("hex");
}

function isAllowedOrigin(origin) {
  if (!origin) return true;
  return corsOrigins.includes(origin);
}

const httpServer = createServer((req, res) => {
  const origin = req.headers.origin;
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader("access-control-allow-origin", origin);
    res.setHeader("vary", "Origin");
  }
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify({ ok: true, service: "convosphere-socket" }));
});

const io = new Server(httpServer, {
  cors: {
    origin: (origin, callback) => {
      if (!isAllowedOrigin(origin)) {
        callback(new Error("Origin not allowed"));
        return;
      }
      callback(null, origin || true);
    },
    credentials: true,
  },
});

const sessionCache = new Map();
const SESSION_CACHE_MS = 30_000;
const callRooms = new Map();

async function getSessionUser(sessionToken) {
  if (!supabase || typeof sessionToken !== "string" || !sessionToken) return null;
  const hash = tokenHash(sessionToken);
  const cached = sessionCache.get(hash);
  if (cached && cached.expiresAt > Date.now()) return cached.user;

  const { data: session, error } = await supabase
    .from("convosphere_sessions")
    .select("user_id, expires_at")
    .eq("token_hash", hash)
    .maybeSingle();
  if (error || !session || Date.parse(session.expires_at) <= Date.now()) return null;
  const user = { id: String(session.user_id) };
  sessionCache.set(hash, { user, expiresAt: Date.now() + SESSION_CACHE_MS });
  return user;
}

async function requireUser(socket, payload = {}) {
  if (socket.data.user?.id) return socket.data.user;
  const handshakeToken = socket.handshake.auth?.sessionToken ?? socket.handshake.query?.sessionToken;
  const payloadToken = payload.sessionToken;
  const user = await getSessionUser(payloadToken ?? handshakeToken);
  if (!user) {
    socket.emit("convosphere:error", { code: "unauthorized", message: "Realtime session is not authorized." });
    return null;
  }
  socket.data.user = user;
  socket.join(`user:${user.id}`);
  return user;
}

async function isChatMember(userId, chatId) {
  if (!supabase || !userId || !chatId) return false;
  const { data, error } = await supabase
    .from("convosphere_chat_members")
    .select("id")
    .eq("user_id", userId)
    .eq("chat_id", chatId)
    .limit(1)
    .maybeSingle();
  return !error && Boolean(data);
}

async function requireChatAccess(socket, payload = {}) {
  const user = await requireUser(socket, payload);
  const chatId = typeof payload.chatId === "string" ? payload.chatId : payload.args?.chatId;
  if (!user || typeof chatId !== "string" || !chatId) return null;
  if (!(await isChatMember(user.id, chatId))) {
    socket.emit("convosphere:error", { code: "forbidden", message: "Realtime chat access denied." });
    return null;
  }
  return { user, chatId };
}

function getCallRoom(callSessionId) {
  if (!callRooms.has(callSessionId)) callRooms.set(callSessionId, new Map());
  return callRooms.get(callSessionId);
}

function leaveCallRoom(socket, callSessionId) {
  const userId = socket.data.user?.id;
  if (!userId || !callSessionId) return;
  const room = callRooms.get(callSessionId);
  if (!room) return;
  if (room.get(userId)?.socketId !== socket.id) return;
  room.delete(userId);
  socket.to(`call:${callSessionId}`).emit("convosphere:call:peer-left", {
    callSessionId,
    peerId: userId,
  });
  if (room.size === 0) callRooms.delete(callSessionId);
}

io.on("connection", (socket) => {
  socket.on("convosphere:identify", async (payload = {}) => {
    const user = await requireUser(socket, payload);
    if (!user) return;
    socket.broadcast.emit("chat:presence", {
      userId: user.id,
      isOnline: true,
      lastSeenAt: Date.now(),
    });
  });

  socket.on("chat:join", async (payload = {}) => {
    const access = await requireChatAccess(socket, payload);
    if (access) socket.join(`chat:${access.chatId}`);
  });

  socket.on("chat:leave", async (payload = {}) => {
    const access = await requireChatAccess(socket, payload);
    if (access) socket.leave(`chat:${access.chatId}`);
  });

  socket.on("chat:typing", async (payload = {}) => {
    const access = await requireChatAccess(socket, payload);
    if (!access) return;
    socket.to(`chat:${access.chatId}`).emit("chat:typing", {
      chatId: access.chatId,
      userId: access.user.id,
      displayName: payload.displayName,
      isTyping: Boolean(payload.isTyping),
      typingUntil: payload.isTyping ? Date.now() + 6000 : 0,
    });
  });

  socket.on("chat:receipt", async (payload = {}) => {
    const access = await requireChatAccess(socket, payload);
    if (!access) return;
    socket.to(`chat:${access.chatId}`).emit("chat:receipt", {
      chatId: access.chatId,
      userId: access.user.id,
      messageIds: Array.isArray(payload.messageIds) ? payload.messageIds : [],
      status: payload.status,
      at: Date.now(),
    });
  });

  socket.on("convosphere:call:join", async (payload = {}) => {
    const access = await requireChatAccess(socket, payload);
    if (!access) return;
    const callSessionId = typeof payload.callSessionId === "string" ? payload.callSessionId : "";
    if (!callSessionId) return;
    const room = getCallRoom(callSessionId);
    const existingPeers = Array.from(room.values())
      .filter((peer) => peer.userId !== access.user.id)
      .map((peer) => ({
        peerId: peer.userId,
        username: peer.displayName,
        isScreenSharing: Boolean(peer.isScreenSharing),
      }));
    room.set(access.user.id, {
      userId: access.user.id,
      socketId: socket.id,
      displayName: typeof payload.displayName === "string" && payload.displayName ? payload.displayName : "ConvoSphere user",
      isScreenSharing: Boolean(payload.isScreenSharing),
      joinedAt: Date.now(),
    });
    socket.join(`call:${callSessionId}`);
    socket.join(`chat:${access.chatId}`);
    socket.emit("convosphere:call:room-peers", {
      callSessionId,
      chatId: access.chatId,
      peers: existingPeers,
    });
    socket.to(`call:${callSessionId}`).emit("convosphere:call:peer-joined", {
      callSessionId,
      chatId: access.chatId,
      peerId: access.user.id,
      username: typeof payload.displayName === "string" && payload.displayName ? payload.displayName : "ConvoSphere user",
      isScreenSharing: Boolean(payload.isScreenSharing),
    });
  });

  socket.on("convosphere:call:leave", async (payload = {}) => {
    const access = await requireChatAccess(socket, payload);
    if (!access) return;
    const callSessionId = typeof payload.callSessionId === "string" ? payload.callSessionId : "";
    if (!callSessionId) return;
    leaveCallRoom(socket, callSessionId);
    socket.leave(`call:${callSessionId}`);
  });

  socket.on("convosphere:call:screen-share-started", async (payload = {}) => {
    const access = await requireChatAccess(socket, payload);
    if (!access) return;
    const callSessionId = typeof payload.callSessionId === "string" ? payload.callSessionId : "";
    if (!callSessionId) return;
    const room = getCallRoom(callSessionId);
    const peer = room.get(access.user.id);
    if (peer) peer.isScreenSharing = true;
    socket.to(`call:${callSessionId}`).emit("convosphere:call:screen-share-started", {
      callSessionId,
      chatId: access.chatId,
      peerId: access.user.id,
    });
  });

  socket.on("convosphere:call:screen-share-stopped", async (payload = {}) => {
    const access = await requireChatAccess(socket, payload);
    if (!access) return;
    const callSessionId = typeof payload.callSessionId === "string" ? payload.callSessionId : "";
    if (!callSessionId) return;
    const room = getCallRoom(callSessionId);
    const peer = room.get(access.user.id);
    if (peer) peer.isScreenSharing = false;
    socket.to(`call:${callSessionId}`).emit("convosphere:call:screen-share-stopped", {
      callSessionId,
      chatId: access.chatId,
      peerId: access.user.id,
    });
  });

  socket.on("convosphere:call:signal", async (payload = {}) => {
    const access = await requireChatAccess(socket, payload);
    if (!access) return;
    const signal = {
      id: typeof payload.id === "string" ? payload.id : `${access.user.id}-${Date.now()}`,
      callSessionId: typeof payload.callSessionId === "string" ? payload.callSessionId : "",
      chatId: access.chatId,
      senderId: access.user.id,
      targetUserId: typeof payload.targetUserId === "string" ? payload.targetUserId : "",
      signalType: typeof payload.signalType === "string" ? payload.signalType : "",
      payload: typeof payload.payload === "string" ? payload.payload : "",
      createdAt: Number(payload.createdAt ?? Date.now()),
    };
    if (!signal.callSessionId || !signal.targetUserId || !signal.signalType || !signal.payload) return;
    io.to(`user:${signal.targetUserId}`).emit("convosphere:call:signal", signal);
    socket.to(`call:${signal.callSessionId}`).emit("convosphere:call:signal", signal);
  });

  socket.on("convosphere:watch", async (payload = {}) => {
    const user = await requireUser(socket, payload.args ?? payload);
    if (!user) return;
    if (typeof payload.path === "string") socket.join(`path:${payload.path}`);
    const chatId = payload.args?.chatId;
    if (typeof chatId === "string" && (await isChatMember(user.id, chatId))) {
      socket.join(`chat:${chatId}`);
    }
  });

  socket.on("convosphere:mutation", async (payload = {}) => {
    const user = await requireUser(socket, payload.args ?? payload);
    if (!user) return;

    const path = typeof payload.path === "string" ? payload.path : "";
    const moduleName = path.split(".")[0];
    const paths = path ? [path, `${moduleName}.list`].filter(Boolean) : [];
    if (moduleName === "calls") {
      paths.push("calls.getActiveCall", "calls.getIncomingCall", "calls.listHistory");
    }
    const chatId = payload.args?.chatId ?? payload.result?.message?.chatId ?? payload.result?.chatId;
    const canUseChat = typeof chatId === "string" ? await isChatMember(user.id, chatId) : false;

    if (path === "chats.sendMessage" && canUseChat) {
      io.to(`chat:${chatId}`).emit("chat:message", {
        chatId,
        message: payload.result?.message ?? payload.result,
        senderId: user.id,
      });
    }

    if ((path === "chats.markDelivered" || path === "chats.markRead") && canUseChat) {
      io.to(`chat:${chatId}`).emit("chat:receipt", {
        chatId,
        userId: user.id,
        status: path === "chats.markRead" ? "read" : "delivered",
        at: Date.now(),
      });
    }

    if (path === "chats.setTyping" && canUseChat) {
      socket.to(`chat:${chatId}`).emit("chat:typing", {
        chatId,
        userId: user.id,
        isTyping: Boolean(payload.args?.isTyping),
        typingUntil: payload.args?.isTyping ? Date.now() + 6000 : 0,
      });
    }

    io.emit("convosphere:invalidate", { paths, chatId: canUseChat ? chatId : undefined });
    if (canUseChat) {
      io.to(`chat:${chatId}`).emit("convosphere:invalidate", {
        paths: [...paths, "chats.list", "chats.listMessages"],
        chatId,
      });
    }
  });

  socket.on("disconnect", () => {
    const userId = socket.data.user?.id;
    for (const callSessionId of Array.from(callRooms.keys())) {
      leaveCallRoom(socket, callSessionId);
    }
    if (userId) {
      socket.broadcast.emit("chat:presence", {
        userId,
        isOnline: false,
        lastSeenAt: Date.now(),
      });
    }
  });
});

httpServer.listen(port, () => {
  console.log(`ConvoSphere Socket.IO server listening on ${port}`);
});
