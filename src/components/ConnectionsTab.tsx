import React, { useEffect, useMemo, useState } from "react";
import { Youtube } from "lucide-react";
import { useMutation } from "../lib/supabaseBackend";
import toast from "react-hot-toast";
import { api } from "../lib/supabaseApi";
import { useThemeContext } from "../contexts/ThemeContext";
import type { UserProfile } from "../lib/appTypes";
import { YOUTUBE_SESSION_STORAGE_KEY } from "../lib/media";
import { SoundManager } from "../utils/sounds";

type YouTubeMediaItem = {
  id: string;
  title: string;
  thumbnailUrl?: string;
  description?: string;
  kind: "video" | "playlist";
};

type YouTubeClaimResponse = {
  youtubeAccessToken?: string;
  youtubeRefreshToken?: string;
  playlists?: Array<{
    id?: string;
    title?: string;
    name?: string;
    thumbnailUrl?: string;
    thumbnail_url?: string;
    description?: string;
  }>;
  videos?: Array<{
    id?: string;
    videoId?: string;
    title?: string;
    name?: string;
    thumbnailUrl?: string;
    thumbnail_url?: string;
    description?: string;
  }>;
};

function normalizeYouTubeLibrary(payload: YouTubeClaimResponse) {
  const playlists = (payload.playlists ?? [])
    .map((item) => {
      const id = item.id?.trim();
      if (!id) return null;
      return {
        id,
        title: item.title?.trim() || item.name?.trim() || "YouTube playlist",
        thumbnailUrl: item.thumbnailUrl ?? item.thumbnail_url,
        description: item.description?.trim(),
        kind: "playlist" as const,
      };
    })
    .filter((item): item is YouTubeMediaItem => item !== null);

  const videos = (payload.videos ?? [])
    .map((item) => {
      const id = item.videoId?.trim() || item.id?.trim();
      if (!id) return null;
      return {
        id,
        title: item.title?.trim() || item.name?.trim() || "YouTube video",
        thumbnailUrl: item.thumbnailUrl ?? item.thumbnail_url,
        description: item.description?.trim(),
        kind: "video" as const,
      };
    })
    .filter((item): item is YouTubeMediaItem => item !== null);

  return [...videos, ...playlists];
}

export default function ConnectionsTab({
  user,
  sessionToken,
}: {
  user: UserProfile;
  sessionToken: string | null;
}) {
  const { theme } = useThemeContext();
  const backendUrl = useMemo(
    () =>
      (import.meta.env.VITE_SUPABASE_FUNCTIONS_URL ?? import.meta.env.VITE_BACKEND_URL)
        ?.trim()
        .replace(/\/+$/, "") ?? "",
    []
  );
  const claimTokens = useMutation(api.oauth.getResult);
  const updateYouTubeConnection = useMutation(api.users.updateYouTubeConnection);
  const removeYouTubeConnection = useMutation(api.users.removeYouTubeConnection);
  const [claimState, setClaimState] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [isRemovingConnection, setIsRemovingConnection] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ytResultKey = params.get("youtube_result_key");

    let cancelled = false;

    if (!ytResultKey) {
      return;
    }

    if (!sessionToken) {
      return;
    }

    setClaimState("loading");

    void claimTokens({ sessionToken, resultKey: ytResultKey })
      .then(async (payload) => {
        if (!payload) {
          throw new Error("YouTube connection could not be claimed.");
        }

        if (!payload.youtubeAccessToken) {
          throw new Error("YouTube access token was missing from the callback.");
        }

        await updateYouTubeConnection({
          sessionToken,
          accessToken: payload.youtubeAccessToken,
          refreshToken: payload.youtubeRefreshToken,
        });

        if (cancelled) return;

        const library = normalizeYouTubeLibrary(payload);
        sessionStorage.setItem(YOUTUBE_SESSION_STORAGE_KEY, JSON.stringify(library));
        setClaimState("success");
        SoundManager.playMediaLaunch();
        toast.success("YouTube connected!");
        window.history.replaceState({}, document.title, window.location.pathname);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setClaimState("error");
        SoundManager.playError();
        toast.error(
          error instanceof Error ? error.message : "Connection failed to complete."
        );
      });

    return () => {
      cancelled = true;
    };
  }, [claimTokens, sessionToken, updateYouTubeConnection]);

  const youtubeConnected = Boolean(user.youtubeConnected);

  const handleRemoveConnection = async () => {
    if (!sessionToken || isRemovingConnection) return;
    setIsRemovingConnection(true);
    try {
      await removeYouTubeConnection({ sessionToken });
      sessionStorage.removeItem(YOUTUBE_SESSION_STORAGE_KEY);
      setClaimState("idle");
      SoundManager.playModalClose();
      toast.success("YouTube connection removed.");
    } catch (error) {
      SoundManager.playError();
      toast.error(error instanceof Error ? error.message : "Could not remove YouTube connection.");
    } finally {
      setIsRemovingConnection(false);
    }
  };

  return (
    <section className="space-y-5">
      <article className="glass-panel border border-app p-5">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-4">
              <div className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-[1rem] bg-[#ff0000] text-white shadow-[0_16px_40px_rgba(255,0,0,0.25)]">
                <Youtube className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-app-muted">Connected Devices</p>
                <h3 className={"mt-2 text-2xl font-semibold text-app"}>YouTube sync</h3>
                <p className={"mt-2 text-sm leading-6 text-app-muted"}>
                  Link your YouTube account so claimed videos, Shorts, and playlists can launch directly into synced rooms.
                </p>
              </div>
            </div>
            <div className={youtubeConnected ? "chip-emerald self-start rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] lg:self-center" : "surface-frost self-start rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-app-muted lg:self-center"}>
              {youtubeConnected ? "Connected" : "Not linked"}
            </div>
          </div>

          {!backendUrl ? (
            <div className="mt-5 border border-amber-300/20 bg-amber-300/10 p-4 text-sm text-amber-50">
              Add `VITE_SUPABASE_FUNCTIONS_URL` so this button can launch your YouTube OAuth route.
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {youtubeConnected ? (
                <button
                  type="button"
                  onClick={() => void handleRemoveConnection()}
                  disabled={isRemovingConnection}
                  className="button-accent inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold disabled:opacity-70"
                >
                  <Youtube className="h-4 w-4" />
                  {isRemovingConnection ? "Removing..." : "Remove connection"}
                </button>
              ) : (
                <a
                  href={`${backendUrl}/auth/youtube?redirect=/connections`}
                  className="button-accent inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold"
                >
                  <Youtube className="h-4 w-4" />
                  Connect YouTube
                </a>
              )}
            </div>
          )}

          {claimState === "loading" && (
            <div className={"mt-4 inline-flex items-center gap-2 rounded-full border border-cyan-200 bg-cyan-50 px-4 py-2 text-sm text-cyan-700"}>
              Connecting YouTube...
            </div>
          )}
      </article>
    </section>
  );
}
