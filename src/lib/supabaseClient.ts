import { createClient } from "@supabase/supabase-js";
import { io, type Socket } from "socket.io-client";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const supabaseFunctionsUrl = import.meta.env.VITE_SUPABASE_FUNCTIONS_URL as string | undefined;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);
export const supabaseFunctionUrl = supabaseFunctionsUrl || (supabaseUrl ? `${supabaseUrl}/functions/v1/convosphere` : "");
export const supabasePublicAnonKey = supabaseAnonKey || "";

export const supabase = createClient(supabaseUrl || "https://example.supabase.co", supabaseAnonKey || "missing-supabase-anon-key", {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

let socket: Socket | null = null;
let socketSessionToken: string | null = null;

export function getRealtimeSocket(sessionToken?: string | null) {
  const socketUrl = import.meta.env.VITE_SOCKET_IO_URL as string | undefined;
  if (!socketUrl) return null;
  const nextToken = sessionToken ?? socketSessionToken;
  if (!socket) {
    socket = io(socketUrl, {
      autoConnect: true,
      auth: nextToken ? { sessionToken: nextToken } : undefined,
      transports: ["websocket", "polling"],
      withCredentials: true,
    });
    socketSessionToken = nextToken ?? null;
  } else if (sessionToken && sessionToken !== socketSessionToken) {
    socketSessionToken = sessionToken;
    socket.auth = { ...(socket.auth as Record<string, unknown>), sessionToken };
    if (socket.connected) socket.disconnect().connect();
  }
  return socket;
}
