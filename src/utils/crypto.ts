const ENCRYPTION_DB_NAME = "convosphere-e2ee";
const ENCRYPTION_STORE_NAME = "keypairs";
const ENCRYPTION_CURVE = "P-256";
const ENCRYPTION_ALGORITHM = "ECDH";
const ENCRYPTION_VERSION = 1;

export const SECURITY_CODE_MECHANISM = "manual_security_code_compare";
export const SECURITY_CODE_VERSION = "pairwise_fingerprint_sha256_v1";

type StoredKeypair = {
  userId: string;
  publicKeyJwk: JsonWebKey;
  privateKeyJwk: JsonWebKey;
  updatedAt: number;
};

type EncryptionRecipient = {
  userId: string;
  publicKey: string;
};

type EncryptionEnvelope = {
  version: number;
  algorithm: "ECDH-AES-GCM" | "ECDH-AES-GCM-CEK";
  iv?: string;
  ciphertext?: string;
  senderEphemeralPublicKey?: string;
  recipients: Record<
    string,
    {
      iv: string;
      ciphertext: string;
    }
  >;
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
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function toHex(value: ArrayBuffer | Uint8Array) {
  const bytes = value instanceof Uint8Array ? value : new Uint8Array(value);
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function decimalGroupsFromDigest(digest: ArrayBuffer, groupCount: number) {
  const bytes = new Uint8Array(digest);
  const groups: string[] = [];
  for (let index = 0; index < groupCount * 2; index += 2) {
    const value = (bytes[index] << 8) + bytes[index + 1];
    groups.push(String(value).padStart(5, "0"));
  }
  return groups.join(" ");
}

function openEncryptionDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(ENCRYPTION_DB_NAME, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(ENCRYPTION_STORE_NAME)) {
        database.createObjectStore(ENCRYPTION_STORE_NAME, { keyPath: "userId" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Failed to open encryption database."));
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>
) {
  const database = await openEncryptionDb();
  return new Promise<T>((resolve, reject) => {
    const transaction = database.transaction(ENCRYPTION_STORE_NAME, mode);
    const store = transaction.objectStore(ENCRYPTION_STORE_NAME);
    const request = operation(store);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB operation failed."));
    transaction.oncomplete = () => database.close();
    transaction.onerror = () => reject(transaction.error ?? new Error("IndexedDB transaction failed."));
  });
}

async function deriveSharedKey(privateKey: CryptoKey, publicKey: CryptoKey) {
  return await crypto.subtle.deriveKey(
    {
      name: ENCRYPTION_ALGORITHM,
      public: publicKey,
    },
    privateKey,
    {
      name: "AES-GCM",
      length: 256,
    },
    false,
    ["encrypt", "decrypt"]
  );
}

async function generateContentEncryptionKey() {
  return await crypto.subtle.generateKey(
    {
      name: "AES-GCM",
      length: 256,
    },
    true,
    ["encrypt", "decrypt"]
  );
}

async function importPublicKeyFromBase64(publicKey: string) {
  const jwk = JSON.parse(new TextDecoder().decode(fromBase64(publicKey))) as JsonWebKey;
  return await crypto.subtle.importKey(
    "jwk",
    jwk,
    {
      name: ENCRYPTION_ALGORITHM,
      namedCurve: ENCRYPTION_CURVE,
    },
    true,
    []
  );
}

export async function hashSecret(value: string) {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return toHex(digest);
}

export async function getPublicKeyFingerprint(publicKey: string) {
  if (!publicKey.trim()) {
    return "";
  }
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(publicKey));
  return toHex(digest);
}

export function formatKeyFingerprint(fingerprint: string, groupSize = 4) {
  const cleaned = fingerprint.replace(/[^a-fA-F0-9]/g, "").toUpperCase();
  if (!cleaned) return "";
  return cleaned.match(new RegExp(`.{1,${groupSize}}`, "g"))?.join(" ") ?? cleaned;
}

export async function buildPairwiseSecurityCode(args: {
  currentUserId: string;
  currentPublicKeyFingerprint: string;
  targetUserId: string;
  targetPublicKeyFingerprint: string;
}) {
  if (!args.currentPublicKeyFingerprint || !args.targetPublicKeyFingerprint) {
    return "";
  }

  const participants = [
    `${args.currentUserId}:${args.currentPublicKeyFingerprint}`,
    `${args.targetUserId}:${args.targetPublicKeyFingerprint}`,
  ].sort();
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`ConvoSphere safety number v1|${participants.join("|")}`)
  );
  return decimalGroupsFromDigest(digest, 6);
}

export async function generateEncryptionKeyPair() {
  const keyPair = await crypto.subtle.generateKey(
    {
      name: ENCRYPTION_ALGORITHM,
      namedCurve: ENCRYPTION_CURVE,
    },
    true,
    ["deriveKey"]
  );

  const [publicKeyJwk, privateKeyJwk] = await Promise.all([
    crypto.subtle.exportKey("jwk", keyPair.publicKey),
    crypto.subtle.exportKey("jwk", keyPair.privateKey),
  ]);

  return {
    keyPair,
    publicKeyJwk,
    privateKeyJwk,
    publicKey: toBase64(new TextEncoder().encode(JSON.stringify(publicKeyJwk))),
  };
}

export async function saveEncryptionKeyPair(
  userId: string,
  publicKeyJwk: JsonWebKey,
  privateKeyJwk: JsonWebKey
) {
  await withStore("readwrite", (store) =>
    store.put({
      userId,
      publicKeyJwk,
      privateKeyJwk,
      updatedAt: Date.now(),
    } satisfies StoredKeypair)
  );
}

export async function loadStoredEncryptionKeyPair(userId: string) {
  const stored = await withStore<StoredKeypair | undefined>("readonly", (store) =>
    store.get(userId)
  );

  if (!stored) {
    return null;
  }

  const [publicKey, privateKey] = await Promise.all([
    crypto.subtle.importKey(
      "jwk",
      stored.publicKeyJwk,
      { name: ENCRYPTION_ALGORITHM, namedCurve: ENCRYPTION_CURVE },
      true,
      []
    ),
    crypto.subtle.importKey(
      "jwk",
      stored.privateKeyJwk,
      { name: ENCRYPTION_ALGORITHM, namedCurve: ENCRYPTION_CURVE },
      true,
      ["deriveKey"]
    ),
  ]);

  return {
    publicKey,
    privateKey,
    publicKeyJwk: stored.publicKeyJwk,
    privateKeyJwk: stored.privateKeyJwk,
  };
}

export async function ensureUserEncryptionKeyPair(userId: string) {
  const existing = await loadStoredEncryptionKeyPair(userId);
  if (existing) {
    const publicKeyJwk = await crypto.subtle.exportKey("jwk", existing.publicKey);
    return {
      publicKey: toBase64(new TextEncoder().encode(JSON.stringify(publicKeyJwk))),
      publicKeyJwk,
      privateKey: existing.privateKey,
      privateKeyJwk: existing.privateKeyJwk,
    };
  }

  const created = await generateEncryptionKeyPair();
  await saveEncryptionKeyPair(userId, created.publicKeyJwk, created.privateKeyJwk);
  return {
    publicKey: created.publicKey,
    publicKeyJwk: created.publicKeyJwk,
    privateKey: created.keyPair.privateKey,
    privateKeyJwk: created.privateKeyJwk,
  };
}

export function isEncryptedMessagePayload(value: string) {
  if (!value.startsWith("{")) return false;
  try {
    const parsed = JSON.parse(value) as Partial<EncryptionEnvelope>;
    return (
      (parsed.algorithm === "ECDH-AES-GCM" || parsed.algorithm === "ECDH-AES-GCM-CEK") &&
      parsed.version === ENCRYPTION_VERSION
    );
  } catch {
    return false;
  }
}

export async function encryptMessageForParticipants(args: {
  plaintext: string;
  senderId: string;
  senderPrivateKey: CryptoKey;
  recipients: EncryptionRecipient[];
}) {
  const recipients = args.recipients.filter((recipient) => recipient.publicKey.trim());
  if (recipients.length === 0) {
    return args.plaintext;
  }

  const envelope: EncryptionEnvelope = {
    version: ENCRYPTION_VERSION,
    algorithm: "ECDH-AES-GCM-CEK",
    recipients: {},
  };
  const contentKey = await generateContentEncryptionKey();
  const senderEphemeralKeyPair = await generateEncryptionKeyPair();
  const contentIv = crypto.getRandomValues(new Uint8Array(12));
  const encodedPlaintext = new TextEncoder().encode(args.plaintext);
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: contentIv },
    contentKey,
    encodedPlaintext
  );
  const rawContentKey = await crypto.subtle.exportKey("raw", contentKey);

  envelope.iv = toBase64(contentIv);
  envelope.ciphertext = toBase64(ciphertext);
  envelope.senderEphemeralPublicKey = senderEphemeralKeyPair.publicKey;

  for (const recipient of recipients) {
    const recipientPublicKey = await importPublicKeyFromBase64(recipient.publicKey);
    const wrappingKey = await deriveSharedKey(
      senderEphemeralKeyPair.keyPair.privateKey,
      recipientPublicKey
    );
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const wrappedContentKey = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      wrappingKey,
      rawContentKey
    );

    envelope.recipients[recipient.userId] = {
      iv: toBase64(iv),
      ciphertext: toBase64(wrappedContentKey),
    };
  }

  return JSON.stringify(envelope);
}

export async function decryptMessageForUser(args: {
  encryptedPayload: string;
  currentUserId: string;
  senderPublicKey: string;
  privateKey: CryptoKey;
}) {
  if (!isEncryptedMessagePayload(args.encryptedPayload)) {
    return args.encryptedPayload;
  }

  try {
    const payload = JSON.parse(args.encryptedPayload) as EncryptionEnvelope;
    const recipientPayload = payload.recipients[args.currentUserId];
    if (!recipientPayload || !args.senderPublicKey.trim()) {
      return "Encrypted message";
    }

    const senderPublicKey = await importPublicKeyFromBase64(
      payload.senderEphemeralPublicKey || args.senderPublicKey
    );
    const sharedKey = await deriveSharedKey(args.privateKey, senderPublicKey);
    if (payload.algorithm === "ECDH-AES-GCM-CEK") {
      if (!payload.iv || !payload.ciphertext) {
        return "Encrypted message";
      }
      const rawContentKey = await crypto.subtle.decrypt(
        {
          name: "AES-GCM",
          iv: fromBase64(recipientPayload.iv),
        },
        sharedKey,
        fromBase64(recipientPayload.ciphertext)
      );
      const contentKey = await crypto.subtle.importKey(
        "raw",
        rawContentKey,
        { name: "AES-GCM" },
        false,
        ["decrypt"]
      );
      const decrypted = await crypto.subtle.decrypt(
        {
          name: "AES-GCM",
          iv: fromBase64(payload.iv),
        },
        contentKey,
        fromBase64(payload.ciphertext)
      );

      return new TextDecoder().decode(decrypted);
    }

    const decrypted = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: fromBase64(recipientPayload.iv),
      },
      sharedKey,
      fromBase64(recipientPayload.ciphertext)
    );

    return new TextDecoder().decode(decrypted);
  } catch {
    return "Encrypted message";
  }
}
