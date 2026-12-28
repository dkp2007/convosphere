import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getRealtimeSocket, isSupabaseConfigured, supabase, supabaseFunctionUrl, supabasePublicAnonKey } from "./supabaseClient";
import type { SupabaseFunctionReference } from "./supabaseApi";
import { addErrorBreadcrumb, captureAppException, getUserFacingErrorMessage } from "./errorMonitoring";

type BackendArgs = Record<string, unknown> | undefined;

const QUERY_REFRESH_MS = 30000;
const BACKEND_AUTH_TIMEOUT_MS = 3000;
const BACKEND_INVOKE_TIMEOUT_MS = 12000;
const BACKEND_ERROR_REPORT_THROTTLE_MS = 15000;
const recentBackendErrors = new Map<string, number>();

function isFunctionReference(value: unknown): value is SupabaseFunctionReference {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    typeof (value as SupabaseFunctionReference).path === "string"
  );
}

function getReferencePath(reference: SupabaseFunctionReference | string) {
  return typeof reference === "string" ? reference : reference.path;
}

function shouldReportBackendError(path: string, message: string) {
  const key = `${path}:${message}`;
  const now = Date.now();
  const lastReportedAt = recentBackendErrors.get(key) ?? 0;
  if (now - lastReportedAt < BACKEND_ERROR_REPORT_THROTTLE_MS) return false;
  recentBackendErrors.set(key, now);
  return true;
}

function reportBackendError(error: unknown, context: Record<string, unknown>) {
  const path = typeof context.path === "string" ? context.path : "unknown";
  const message = getUserFacingErrorMessage(error, "Backend request failed.");
  if (!shouldReportBackendError(path, message)) return;
  captureAppException(error, {
    source: "supabase_backend",
    ...context,
  });
}

function withBackendTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string) {
  let timeoutId: number | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = window.setTimeout(() => reject(new Error(message)), timeoutMs);
  });
  return Promise.race([promise, timeout]).finally(() => window.clearTimeout(timeoutId));
}

async function invokeConvoSphereDirect(
  kind: "query" | "mutation" | "action",
  path: string,
  args: BackendArgs,
  sessionToken?: string | null
) {
  if (!supabaseFunctionUrl || !supabasePublicAnonKey) {
    throw new Error("Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.");
  }

  const response = await withBackendTimeout(
    fetch(supabaseFunctionUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${sessionToken || supabasePublicAnonKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ kind, path, args: args ?? {} }),
    }),
    BACKEND_INVOKE_TIMEOUT_MS,
    "ConvoSphere backend request timed out."
  );
  const data = await response.json().catch(() => null);
  return {
    data,
    error: response.ok ? null : data?.error ?? response.statusText,
  };
}

async function callBackend<T>(
  kind: "query" | "mutation" | "action",
  reference: SupabaseFunctionReference | string,
  args?: BackendArgs
): Promise<T> {
  if (!isSupabaseConfigured) {
    throw new Error("Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.");
  }

  const path = getReferencePath(reference);
  let sessionTokenPresent = false;
  let data: unknown;
  let error: unknown;
  let sessionToken: string | null = null;
  try {
    const sessionResponse = await withBackendTimeout(
      supabase.auth.getSession(),
      BACKEND_AUTH_TIMEOUT_MS,
      "Supabase session lookup timed out."
    ).catch((authError) => {
      addErrorBreadcrumb("Supabase session lookup timed out", {
        path,
        message: getUserFacingErrorMessage(authError, "Session lookup failed."),
      }, "warning");
      return { data: { session: null } };
    });
    sessionToken = sessionResponse.data.session?.access_token ?? null;
    sessionTokenPresent = Boolean(sessionToken);
    let response;
    try {
      response = await withBackendTimeout(
        supabase.functions.invoke("convosphere", {
          body: { kind, path, args: args ?? {} },
          headers: sessionToken
            ? {
                Authorization: `Bearer ${sessionToken}`,
              }
            : undefined,
        }),
        BACKEND_INVOKE_TIMEOUT_MS,
        "ConvoSphere backend request timed out."
      );
    } catch (invokeError) {
      addErrorBreadcrumb("Supabase invoke fallback", {
        path,
        message: getUserFacingErrorMessage(invokeError, "Invoke failed."),
      }, "warning");
      response = await invokeConvoSphereDirect(kind, path, args, sessionToken);
    }
    if (response.error) {
      addErrorBreadcrumb("Supabase invoke response fallback", {
        path,
        message: getUserFacingErrorMessage(response.error, "Invoke response failed."),
      }, "warning");
      response = await invokeConvoSphereDirect(kind, path, args, sessionToken);
    }
    data = response.data;
    error = response.error;
  } catch (invokeError) {
    reportBackendError(invokeError, {
      kind,
      path,
      phase: "invoke",
      sessionTokenPresent,
    });
    throw new Error(getUserFacingErrorMessage(invokeError, "Could not reach ConvoSphere. Please try again."));
  }

  if (error) {
    reportBackendError(error, {
      kind,
      path,
      phase: "response",
      sessionTokenPresent,
    });
    throw new Error(getUserFacingErrorMessage(error, "ConvoSphere could not complete that request."));
  }
  if (data && typeof data === "object" && "error" in data && (data as { error?: unknown }).error) {
    const backendError = new Error(String((data as { error?: unknown }).error));
    reportBackendError(backendError, {
      kind,
      path,
      phase: "function",
      sessionTokenPresent,
    });
    throw new Error(getUserFacingErrorMessage(backendError, "ConvoSphere could not complete that request."));
  }
  return (data && typeof data === "object" && "result" in data ? (data as { result?: unknown }).result : data) as T;
}

export function useQuery<T = unknown>(
  reference: SupabaseFunctionReference | string,
  args: BackendArgs | "skip",
  refreshMs = QUERY_REFRESH_MS
) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [version, setVersion] = useState(0);
  const argsKey = useMemo(() => JSON.stringify(args === "skip" ? null : args ?? {}), [args]);
  const latestRequest = useRef(0);

  useEffect(() => {
    if (args === "skip" || !isFunctionReference(reference)) {
      setData(undefined);
      return;
    }

    if (document.visibilityState === "hidden") {
      return;
    }

    let cancelled = false;
    const requestId = latestRequest.current + 1;
    latestRequest.current = requestId;

    void callBackend<T>("query", reference, args)
      .then((result) => {
        if (!cancelled && latestRequest.current === requestId) {
          setData(result);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          addErrorBreadcrumb("Supabase query failed", {
            path: reference.path,
            message: getUserFacingErrorMessage(error, "Query failed."),
          }, "warning");
          console.error(`Supabase query failed: ${reference.path}`, error);
          setData(undefined);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [argsKey, reference, version]);

  useEffect(() => {
    if (args === "skip" || !isFunctionReference(reference)) {
      return;
    }

    const sessionToken = args && typeof args !== "string" && typeof args.sessionToken === "string" ? args.sessionToken : null;
    const socket = getRealtimeSocket(sessionToken);
    const refresh = (payload?: { paths?: string[]; chatId?: string }) => {
      const argsChatId = args && typeof args !== "string" && typeof args.chatId === "string" ? args.chatId : null;
      if (
        (!payload?.paths || payload.paths.includes(reference.path)) &&
        (!payload?.chatId || !argsChatId || payload.chatId === argsChatId)
      ) {
        setVersion((current) => current + 1);
      }
    };
    const chatRefresh = (payload?: { chatId?: string }) => {
      const argsChatId = args && typeof args !== "string" && typeof args.chatId === "string" ? args.chatId : null;
      if (!argsChatId || !payload?.chatId || payload.chatId === argsChatId) {
        setVersion((current) => current + 1);
      }
    };
    let interval: number | null = null;
    const startPolling = () => {
      if (document.visibilityState === "visible" && interval === null) {
        interval = window.setInterval(() => setVersion((current) => current + 1), refreshMs);
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        setVersion((current) => current + 1);
        startPolling();
      } else if (interval !== null) {
        window.clearInterval(interval);
        interval = null;
      }
    };
    startPolling();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    socket?.on("convosphere:invalidate", refresh);
    socket?.on("chat:message", chatRefresh);
    socket?.on("chat:receipt", chatRefresh);
    socket?.on("chat:typing", chatRefresh);
    socket?.emit("convosphere:watch", { path: reference.path, args });

    return () => {
      if (interval !== null) window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      socket?.off("convosphere:invalidate", refresh);
      socket?.off("chat:message", chatRefresh);
      socket?.off("chat:receipt", chatRefresh);
      socket?.off("chat:typing", chatRefresh);
    };
  }, [argsKey, reference, refreshMs]);

  return data;
}

export function useMutation<TArgs extends BackendArgs = BackendArgs, TResult = unknown>(
  reference: SupabaseFunctionReference | string
) {
  return useCallback(
    async (args?: TArgs) => {
      const result = await callBackend<TResult>("mutation", reference, args);
      const sessionToken = args && typeof args.sessionToken === "string" ? args.sessionToken : null;
      getRealtimeSocket(sessionToken)?.emit("convosphere:mutation", {
        path: getReferencePath(reference),
        args: args ?? {},
        result,
      });
      return result;
    },
    [reference]
  );
}

export function useAction<TArgs extends BackendArgs = BackendArgs, TResult = unknown>(
  reference: SupabaseFunctionReference | string
) {
  return useCallback((args?: TArgs) => callBackend<TResult>("action", reference, args), [reference]);
}

export function useSupabaseAuth() {
  return {
    isAuthenticated: isSupabaseConfigured,
    isLoading: false,
  };
}
