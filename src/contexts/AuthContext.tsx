import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useMutation, useQuery } from "../lib/supabaseBackend";
import toast from "react-hot-toast";
import { api } from "../lib/supabaseApi";
import { supabase } from "../lib/supabaseClient";
import { SESSION_STORAGE_KEY } from "../lib/supabaseSession";
import type { AppTheme, UserProfile } from "../lib/appTypes";
import { captureAppException, setErrorMonitoringUser } from "../lib/errorMonitoring";
import { posthog } from "../lib/posthog";
import { ensureUserEncryptionKeyPair, getPublicKeyFingerprint, loadStoredEncryptionKeyPair } from "../utils/crypto";
import { getDeviceName, getOrCreateDeviceId } from "../utils/deviceIdentity";
import type { ClientSecurityContext } from "../utils/securityTelemetry";

const INTRO_SEEN_KEY = "cs_intro_seen";

function markIntroSeen() {
  try {
    window.localStorage.setItem(INTRO_SEEN_KEY, "1");
  } catch {
    // Intro persistence is best effort when browser storage is unavailable.
  }
}

type EnrollmentStatus = {
  email: string;
  emailVerified: boolean;
  termsAccepted: boolean;
  privacyAccepted: boolean;
  enrolled: boolean;
  virtualNumber: string;
};

type AppSessionResult = {
  ok?: boolean;
  error?: string;
  sessionToken?: string;
  enrollmentRequired?: boolean;
  enrollment?: EnrollmentStatus;
  user?: UserProfile;
};

interface AuthContextValue {
  user: UserProfile | null;
  sessionToken: string | null;
  pendingEnrollment: EnrollmentStatus | null;
  loading: boolean;
  signUp: (email: string, password: string, displayName: string, clientContext?: ClientSecurityContext, captchaToken?: string) => Promise<void>;
  signIn: (email: string, password: string, clientContext?: ClientSecurityContext, captchaToken?: string) => Promise<void>;
  signInWithMagicLink: (email: string, captchaToken?: string) => Promise<void>;
  resendMagicLink: (email: string, captchaToken?: string) => Promise<void>;
  signInWithSupabaseGoogle: (captchaToken?: string) => Promise<void>;
  completeEnrollment: (acceptTerms: boolean, acceptPrivacy: boolean) => Promise<void>;
  completeQrSignIn: (sessionToken: string, displayName?: string | null) => void;
  signOut: () => Promise<void>;
  updateProfile: (updates: {
    displayName: string;
    bio?: string;
    avatarUrl?: string;
    avatarStorageId?: string;
    theme?: AppTheme;
    language?: string;
    statusMessage?: string;
    accentColor?: string;
  }) => Promise<void>;
  deleteAccount: () => Promise<void>;
  encryptionReady: boolean;
  currentDeviceId: string;
  currentDeviceName: string;
  currentPublicKeyFingerprint: string;
  getEncryptionPrivateKey: () => Promise<CryptoKey | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function useAuthContext() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuthContext must be used inside AuthProvider");
  }
  return context;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [sessionToken, setSessionToken] = useState<string | null>(() =>
    localStorage.getItem(SESSION_STORAGE_KEY)
  );
  const [encryptionReady, setEncryptionReady] = useState(false);
  const [currentDeviceId, setCurrentDeviceId] = useState("");
  const [currentDeviceName, setCurrentDeviceName] = useState("");
  const [currentPublicKeyFingerprint, setCurrentPublicKeyFingerprint] = useState("");
  const [externalAuthLoading, setExternalAuthLoading] = useState(true);
  const [pendingEnrollment, setPendingEnrollment] = useState<EnrollmentStatus | null>(null);

  const signInWithExternalProviderMutation = useMutation<Record<string, unknown>, AppSessionResult>(api.auth.signInWithExternalProvider);
  const completeEnrollmentMutation = useMutation<Record<string, unknown>, AppSessionResult>(api.auth.completeEnrollment);
  const signOutMutation = useMutation(api.auth.signOut);
  const heartbeatMutation = useMutation(api.users.heartbeat);
  const updateProfileMutation = useMutation(api.users.updateProfile);
  const deleteAccountMutation = useMutation(api.users.deleteAccount);
  const savePublicKeyMutation = useMutation(api.users.savePublicKey);

  const user = useQuery(
    api.auth.restoreSession,
    sessionToken ? { sessionToken } : "skip"
  );

  const completeSupabaseSession = useCallback(async (displayName?: string) => {
    const { data, error } = await supabase.auth.getUser();
    if (error) throw error;
    const authUser = data.user;
    if (!authUser) throw new Error("Supabase authentication did not return a user.");

    const result = await signInWithExternalProviderMutation({
      provider: "supabase",
      subject: authUser.id,
      email: authUser.email ?? "",
      displayName:
        displayName ||
        String(authUser.user_metadata?.display_name ?? authUser.user_metadata?.name ?? "").trim() ||
        authUser.email?.split("@")[0] ||
        "ConvoSphere User",
    });
    if (result.enrollmentRequired) {
      markIntroSeen();
      setPendingEnrollment(result.enrollment ?? null);
      return result;
    }
    if (!result.ok || !result.sessionToken) {
      throw new Error(result.error ?? "Could not create your ConvoSphere session.");
    }
    setPendingEnrollment(null);
    setSessionToken(result.sessionToken);
    markIntroSeen();
    return result;
  }, [signInWithExternalProviderMutation]);

  useEffect(() => {
    let cancelled = false;
    void supabase.auth.getSession()
      .then(async ({ data }) => {
        if (cancelled) return;
        if (!data.session || sessionToken) return;
        await completeSupabaseSession();
      })
      .catch((error) => {
        if (cancelled) return;
        captureAppException(error, {
          source: "supabase_session_restore",
        });
      })
      .finally(() => {
        if (!cancelled) {
          setExternalAuthLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [completeSupabaseSession, sessionToken]);

  useEffect(() => {
    if (sessionToken) {
      localStorage.setItem(SESSION_STORAGE_KEY, sessionToken);
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  }, [sessionToken]);

  useEffect(() => {
    if (sessionToken && user === null) {
      setSessionToken(null);
    }
  }, [sessionToken, user]);

  useEffect(() => {
    if (!sessionToken || user !== undefined || externalAuthLoading) return;
    const timeout = window.setTimeout(() => {
      setSessionToken(null);
      toast.error("Your saved session expired. Please sign in again.");
    }, 8000);
    return () => window.clearTimeout(timeout);
  }, [externalAuthLoading, sessionToken, user]);

  useEffect(() => {
    let cancelled = false;

    const provisionKeys = async () => {
      if (!sessionToken || !user) {
        setEncryptionReady(false);
        return;
      }

      try {
        const ensured = await ensureUserEncryptionKeyPair(user.id);
        const deviceId = getOrCreateDeviceId();
        const deviceName = getDeviceName();
        const publicKeyFingerprint = await getPublicKeyFingerprint(ensured.publicKey);
        if (cancelled) return;

        setCurrentDeviceId(deviceId);
        setCurrentDeviceName(deviceName);
        setCurrentPublicKeyFingerprint(publicKeyFingerprint);

        if (
          user.publicKey !== ensured.publicKey ||
          user.publicKeyFingerprint !== publicKeyFingerprint ||
          user.publicKeyDeviceId !== deviceId
        ) {
          await savePublicKeyMutation({
            sessionToken,
            publicKey: ensured.publicKey,
            publicKeyFingerprint,
            deviceId,
            deviceName,
          });
        }

        if (!cancelled) {
          setEncryptionReady(true);
        }
      } catch (error) {
        captureAppException(error, {
          source: "encryption_key_provisioning",
          userId: user.id,
        });
        if (!cancelled) {
          setEncryptionReady(false);
          toast.error(error instanceof Error ? error.message : "Encryption setup failed");
        }
      }
    };

    void provisionKeys();

    return () => {
      cancelled = true;
    };
  }, [savePublicKeyMutation, sessionToken, user]);

  useEffect(() => {
    if (!sessionToken || !user) return;
    void heartbeatMutation({ sessionToken });
    let interval: number | null = null;
    const startHeartbeat = () => {
      if (document.visibilityState === "visible" && interval === null) {
        interval = window.setInterval(() => {
          void heartbeatMutation({ sessionToken });
        }, 60000);
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void heartbeatMutation({ sessionToken });
        startHeartbeat();
      } else if (interval !== null) {
        window.clearInterval(interval);
        interval = null;
      }
    };
    startHeartbeat();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      if (interval !== null) window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [heartbeatMutation, sessionToken, user]);

  useEffect(() => {
    if (user && sessionToken) {
      posthog.identify(String(user.id), {
        email: user.email,
        displayName: user.displayName,
      });
      setErrorMonitoringUser({
        id: String(user.id),
        email: user.email,
        displayName: user.displayName,
      });
      return;
    }

    posthog.reset();
    setErrorMonitoringUser(null);
  }, [sessionToken, user]);

  const signUp = useCallback(
    async (email: string, password: string, displayName: string, clientContext?: ClientSecurityContext, captchaToken?: string) => {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: window.location.origin,
          captchaToken,
          data: {
            display_name: displayName,
            client_context: clientContext,
          },
        },
      });
      if (error) {
        throw error;
      }
      markIntroSeen();
      if (!data.session) {
        toast.success("Check your email to confirm your Supabase account.");
        return;
      }
      const result = await completeSupabaseSession(displayName);
      toast.success(result.enrollmentRequired ? "Finish email verification and accept the policies to receive your ConvoNumber." : `Welcome to ConvoSphere, ${result.user?.displayName ?? displayName}`);
    },
    [completeSupabaseSession]
  );

  const signIn = useCallback(
    async (email: string, password: string, clientContext?: ClientSecurityContext, captchaToken?: string) => {
      void clientContext;
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
        options: { captchaToken },
      });
      if (error) {
        throw error;
      }
      const result = await completeSupabaseSession();
      toast.success(result.enrollmentRequired ? "Finish email verification and accept the policies to receive your ConvoNumber." : `Welcome back, ${result.user?.displayName ?? "friend"}`);
    },
    [completeSupabaseSession]
  );

  const signInWithMagicLink = useCallback(async (email: string, captchaToken?: string) => {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: window.location.origin,
        captchaToken,
      },
    });
    if (error) {
      throw error;
    }
    toast.success("Magic link sent. Check your email.");
  }, []);

  const resendMagicLink = useCallback(async (email: string, captchaToken?: string) => {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: window.location.origin,
        captchaToken,
      },
    });
    if (error) {
      throw error;
    }
    toast.success("Magic link resent.");
  }, []);

  const signOut = useCallback(async () => {
    if (sessionToken) {
      await signOutMutation({ sessionToken });
    }
    await supabase.auth.signOut();
    try {
      window.localStorage.removeItem(INTRO_SEEN_KEY);
    } catch {
      // Best effort when browser storage is unavailable.
    }
    setPendingEnrollment(null);
    setSessionToken(null);
    toast.success("Signed out");
  }, [sessionToken, signOutMutation]);

  const signInWithSupabaseGoogle = useCallback(async (captchaToken?: string) => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin,
        captchaToken,
      },
    });
    if (error) {
      throw error;
    }
  }, []);

  const completeEnrollment = useCallback(async (acceptTerms: boolean, acceptPrivacy: boolean) => {
    const result = await completeEnrollmentMutation({ acceptTerms, acceptPrivacy });
    if (!result.ok || !result.sessionToken) {
      throw new Error(result.error ?? "Could not complete verified enrollment.");
    }
    setPendingEnrollment(null);
    setSessionToken(result.sessionToken);
    toast.success(result.user?.virtualNumber ? "Your ConvoNumber " + result.user.virtualNumber + " is ready." : "Verified enrollment is complete.");
  }, [completeEnrollmentMutation]);

  const completeQrSignIn = useCallback((nextSessionToken: string, displayName?: string | null) => {
    markIntroSeen();
    setSessionToken(nextSessionToken);
    toast.success(`Linked ${displayName ?? "your account"}`);
  }, []);

  const updateProfile = useCallback(
    async (updates: {
      displayName: string;
      bio?: string;
      avatarUrl?: string;
      avatarStorageId?: string;
      theme?: AppTheme;
      language?: string;
      statusMessage?: string;
      accentColor?: string;
    }) => {
      if (!sessionToken) return;
      await updateProfileMutation({ sessionToken, ...updates });
      toast.success("Profile updated");
    },
    [sessionToken, updateProfileMutation]
  );

  const deleteAccount = useCallback(async () => {
    if (!sessionToken) return;
    await deleteAccountMutation({ sessionToken });
    setSessionToken(null);
    toast.success("Your account has been removed");
  }, [deleteAccountMutation, sessionToken]);

  const getEncryptionPrivateKey = useCallback(async () => {
    if (!user) return null;
    const stored = await loadStoredEncryptionKeyPair(user.id);
    return stored?.privateKey ?? null;
  }, [user]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: user ?? null,
      sessionToken,
      pendingEnrollment,
      loading: externalAuthLoading || (Boolean(sessionToken) && user === undefined),
      signUp,
      signIn,
      signInWithMagicLink,
      resendMagicLink,
      signInWithSupabaseGoogle,
      completeEnrollment,
      completeQrSignIn,
      signOut,
      updateProfile,
      deleteAccount,
      encryptionReady,
      currentDeviceId,
      currentDeviceName,
      currentPublicKeyFingerprint,
      getEncryptionPrivateKey,
    }),
    [
      deleteAccount,
      encryptionReady,
      externalAuthLoading,
      currentDeviceId,
      currentDeviceName,
      currentPublicKeyFingerprint,
      getEncryptionPrivateKey,
      sessionToken,
      completeQrSignIn,
      signIn,
      signInWithMagicLink,
      resendMagicLink,
      signInWithSupabaseGoogle,
      signOut,
      signUp,
      updateProfile,
      user,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
