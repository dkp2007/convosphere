import type { ChatSummary, MessageRecord } from "../lib/appTypes";
import { getDisplayName } from "./users";

const CHAT_CACHE_KEY = "convosphere-chat-cache-v1";
const CHAT_CACHE_SECRET_KEY = "convosphere-chat-cache-secret-v1";
const CHAT_CACHE_ENABLED_KEY = "convosphere-chat-cache-enabled";
const CHAT_CACHE_BACKUP_AT_KEY = "convosphere-chat-cache-backup-at";
const BACKUP_KDF_ITERATIONS = 310000;

type CachedChatEntry = {
  chatId: string;
  title: string;
  isGroup: boolean;
  updatedAt: number;
  participants: Array<{
    id: string;
    displayName: string;
    avatarUrl: string;
    convoNumber: string;
  }>;
  messages: MessageRecord[];
};

type CacheEnvelope = {
  version: 1;
  algorithm: "AES-GCM";
  iv: string;
  ciphertext: string;
};

type CacheStore = Record<string, Record<string, CachedChatEntry>>;

type PassphraseBackupEnvelope = {
  version: 2;
  type: "convosphere-chat-backup";
  algorithm: "PBKDF2-SHA256-AES-GCM";
  kdf: {
    name: "PBKDF2";
    hash: "SHA-256";
    iterations: number;
    salt: string;
  };
  iv: string;
  ciphertext: string;
  metadata: {
    exportedAt: number;
    userId: string;
    deviceId: string;
    publicKeyFingerprint: string;
    chatCount: number;
  };
};

function toBase64(value: ArrayBuffer | Uint8Array) {
  const bytes = value instanceof Uint8Array ? value : new Uint8Array(value);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

function fromBase64(value: string) {
  const binary = atob(value);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function getSessionKey() {
  const existing = sessionStorage.getItem(CHAT_CACHE_SECRET_KEY);
  if (existing) {
    return crypto.subtle.importKey("raw", fromBase64(existing), "AES-GCM", false, ["encrypt", "decrypt"]);
  }

  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  const raw = await crypto.subtle.exportKey("raw", key);
  sessionStorage.setItem(CHAT_CACHE_SECRET_KEY, toBase64(raw));
  return key;
}

async function deriveBackupKey(passphrase: string, salt: Uint8Array) {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );

  return await crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations: BACKUP_KDF_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

async function readStore() {
  const encrypted = sessionStorage.getItem(CHAT_CACHE_KEY);
  if (!encrypted) {
    return {} as CacheStore;
  }

  try {
    const envelope = JSON.parse(encrypted) as CacheEnvelope;
    const key = await getSessionKey();
    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromBase64(envelope.iv) },
      key,
      fromBase64(envelope.ciphertext),
    );
    return JSON.parse(new TextDecoder().decode(decrypted)) as CacheStore;
  } catch {
    sessionStorage.removeItem(CHAT_CACHE_KEY);
    return {} as CacheStore;
  }
}

async function writeStore(store: CacheStore) {
  const key = await getSessionKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = new TextEncoder().encode(JSON.stringify(store));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext);
  const envelope: CacheEnvelope = {
    version: 1,
    algorithm: "AES-GCM",
    iv: toBase64(iv),
    ciphertext: toBase64(ciphertext),
  };
  sessionStorage.setItem(CHAT_CACHE_KEY, JSON.stringify(envelope));
}

export function getChatCacheEnabled() {
  const stored = localStorage.getItem(CHAT_CACHE_ENABLED_KEY);
  return stored === null ? true : stored === "true";
}

export function setChatCacheEnabled(value: boolean) {
  localStorage.setItem(CHAT_CACHE_ENABLED_KEY, String(value));
}

export function getLastChatBackupAt() {
  const stored = localStorage.getItem(CHAT_CACHE_BACKUP_AT_KEY);
  return stored ? Number(stored) || null : null;
}

export function setLastChatBackupAt(value: number) {
  localStorage.setItem(CHAT_CACHE_BACKUP_AT_KEY, String(value));
}

export async function clearSessionChatCache(userId?: string) {
  if (!userId) {
    sessionStorage.removeItem(CHAT_CACHE_KEY);
    return;
  }

  const store = await readStore();
  delete store[userId];
  if (Object.keys(store).length === 0) {
    sessionStorage.removeItem(CHAT_CACHE_KEY);
    return;
  }
  await writeStore(store);
}

export async function saveChatToSessionCache(args: {
  userId: string;
  chat: ChatSummary;
  messages: MessageRecord[];
}) {
  const store = await readStore();
  const title = args.chat.isGroup
    ? args.chat.name || "Untitled group"
    : getDisplayName(
        args.chat.participants.find((participant) => participant.userId !== args.userId)?.user,
        "Direct chat",
      );

  store[args.userId] = {
    ...(store[args.userId] ?? {}),
    [args.chat.id]: {
      chatId: args.chat.id,
      title,
      isGroup: args.chat.isGroup,
      updatedAt: Date.now(),
      participants: args.chat.participants.map((participant) => ({
        id: participant.user.id,
        displayName: getDisplayName(participant.user),
        avatarUrl: participant.user.avatarUrl,
        convoNumber: participant.user.virtualNumber,
      })),
      messages: args.messages,
    },
  };

  await writeStore(store);
}

export async function readChatCacheSnapshot(userId: string) {
  const store = await readStore();
  return store[userId] ?? {};
}

export function exportEncryptedChatCacheEnvelope() {
  return sessionStorage.getItem(CHAT_CACHE_KEY);
}

export async function exportPassphraseEncryptedChatBackup(args: {
  userId: string;
  passphrase: string;
  deviceId: string;
  publicKeyFingerprint: string;
}) {
  const store = await readStore();
  const userStore = store[args.userId] ?? {};
  const chatCount = Object.keys(userStore).length;
  if (chatCount === 0) {
    return null;
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveBackupKey(args.passphrase, salt);
  const plaintext = new TextEncoder().encode(
    JSON.stringify({
      version: 1,
      exportedAt: Date.now(),
      userId: args.userId,
      chats: userStore,
    }),
  );
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext);

  const envelope: PassphraseBackupEnvelope = {
    version: 2,
    type: "convosphere-chat-backup",
    algorithm: "PBKDF2-SHA256-AES-GCM",
    kdf: {
      name: "PBKDF2",
      hash: "SHA-256",
      iterations: BACKUP_KDF_ITERATIONS,
      salt: toBase64(salt),
    },
    iv: toBase64(iv),
    ciphertext: toBase64(ciphertext),
    metadata: {
      exportedAt: Date.now(),
      userId: args.userId,
      deviceId: args.deviceId,
      publicKeyFingerprint: args.publicKeyFingerprint,
      chatCount,
    },
  };

  return JSON.stringify(envelope, null, 2);
}
