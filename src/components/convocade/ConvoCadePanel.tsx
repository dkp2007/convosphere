import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import type { ChatSummary, TabType, UserProfile } from "../../lib/appTypes";
import ConvoCadeDetail, { type ConvoCadePlayMode } from "./ConvoCadeDetail";
import ConvoCadeEmptyState from "./ConvoCadeEmptyState";
import ConvoCadeSidebar from "./ConvoCadeSidebar";
import { gameLibrary, getAvailableGameLobbies } from "./data";
import { useThemeContext } from "../../contexts/ThemeContext";
import styles from "./GamePlayground.module.css";

type ConvoCadePanelProps = {
  chats: ChatSummary[];
  user: UserProfile;
  selectedGameId: string | null;
  minimizedGameIds: string[];
  requestedPlayMode?: ConvoCadePlayMode | null;
  onOpenChatLobby: (chatId: string) => void;
  onChallengeLobby: (
    chatId: string,
    gameId: string,
    title: string,
    gameTitle: string
  ) => Promise<boolean>;
  onTabChange: (tab: TabType) => void;
  onSelectedGameChange: (gameId: string | null) => void;
  onMinimizedGameIdsChange: (gameIds: string[]) => void;
  onLobbyOpened: (title: string, gameTitle: string) => void;
};

export default function ConvoCadePanel({
  chats,
  user,
  selectedGameId,
  minimizedGameIds,
  requestedPlayMode,
  onOpenChatLobby,
  onChallengeLobby,
  onTabChange,
  onSelectedGameChange,
  onMinimizedGameIdsChange,
  onLobbyOpened,
}: ConvoCadePanelProps) {
  const { theme } = useThemeContext();
  const [documentTheme, setDocumentTheme] = useState<"light" | "dark">(() => {
    if (typeof document === "undefined") {
      return theme;
    }
    return document.documentElement.dataset.theme === "dark" || document.documentElement.classList.contains("dark")
      ? "dark"
      : theme;
  });
  const [isGameOpen, setIsGameOpen] = useState(false);
  const [playMode, setPlayMode] = useState<ConvoCadePlayMode>("computer");
  const arcadeTheme = documentTheme;

  useEffect(() => {
    if (requestedPlayMode) {
      setPlayMode(requestedPlayMode);
    }
  }, [requestedPlayMode]);

  useEffect(() => {
    const updateDocumentTheme = () => {
      const root = document.documentElement;
      const isDocumentDark = root.dataset.theme === "dark" || root.classList.contains("dark");
      setDocumentTheme(isDocumentDark || theme === "dark" ? "dark" : "light");
    };

    updateDocumentTheme();
    const observer = new MutationObserver(updateDocumentTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme"],
    });

    return () => observer.disconnect();
  }, [theme]);

  const selectedGame = useMemo(
    () => gameLibrary.find((entry) => entry.id === selectedGameId) ?? null,
    [selectedGameId]
  );

  useEffect(() => {
    if (!selectedGameId) {
      setIsGameOpen(false);
      return;
    }
    if (!minimizedGameIds.includes(selectedGameId)) {
      return;
    }
    setIsGameOpen(true);
    onMinimizedGameIdsChange(minimizedGameIds.filter((id) => id !== selectedGameId));
  }, [minimizedGameIds, onMinimizedGameIdsChange, selectedGameId]);

  const handleSelectGame = useCallback((gameId: string) => {
    const isMinimized = minimizedGameIds.includes(gameId);
    if (isMinimized) {
      onMinimizedGameIdsChange(minimizedGameIds.filter((id) => id !== gameId));
    }
    setIsGameOpen(isMinimized);
    onSelectedGameChange(gameId);
  }, [minimizedGameIds, onMinimizedGameIdsChange, onSelectedGameChange]);

  const handleStartGame = useCallback(() => {
    if (!selectedGameId) return;
    onMinimizedGameIdsChange(minimizedGameIds.filter((id) => id !== selectedGameId));
    setIsGameOpen(true);
  }, [minimizedGameIds, onMinimizedGameIdsChange, selectedGameId]);

  const handleMinimizeGame = useCallback(() => {
    if (!selectedGameId) return;
    onMinimizedGameIdsChange(minimizedGameIds.includes(selectedGameId) ? minimizedGameIds : [selectedGameId, ...minimizedGameIds]);
    setIsGameOpen(false);
    onSelectedGameChange(null);
  }, [minimizedGameIds, onMinimizedGameIdsChange, onSelectedGameChange, selectedGameId]);

  const handleCloseGame = useCallback(() => {
    if (selectedGameId) {
      onMinimizedGameIdsChange(minimizedGameIds.filter((id) => id !== selectedGameId));
    }
    setIsGameOpen(false);
  }, [minimizedGameIds, onMinimizedGameIdsChange, selectedGameId]);

  const availableLobbies = useMemo(
    () => (selectedGame ? getAvailableGameLobbies(chats, selectedGame) : []),
    [chats, selectedGame]
  );
  const shellVars = useMemo(
    () => ({
      "--convocade-accent-rgb": selectedGame?.accentRgb ?? "236 91 109",
    }) as CSSProperties,
    [selectedGame?.accentRgb]
  );

  return (
    <section
      className={`convo-cade-view convo-rounded-zone ${styles.root} flex h-full min-h-0 flex-col overflow-hidden bg-app text-app xl:grid xl:grid-cols-[292px_minmax(0,1fr)]`}
      data-convocade-theme={arcadeTheme}
      style={shellVars}
    >
      <ConvoCadeSidebar
        games={gameLibrary}
        selectedGameId={selectedGameId}
        minimizedGameIds={minimizedGameIds}
        themeMode={arcadeTheme}
        onSelectGame={handleSelectGame}
      />

      <main className="relative flex h-full flex-col overflow-hidden bg-transparent">
        {selectedGame ? (
          <ConvoCadeDetail
            game={selectedGame}
            lobbies={availableLobbies}
            user={user}
            gameShellStyle={shellVars}
            gameShellTheme={arcadeTheme}
            isGameOpen={isGameOpen}
            playMode={playMode}
            onPlayModeChange={setPlayMode}
            onStartGame={handleStartGame}
            onMinimizeGame={handleMinimizeGame}
            onCloseGame={handleCloseGame}
            onOpenLobby={async (chatId, gameId, title, gameTitle) => {
              const started = await onChallengeLobby(chatId, gameId, title, gameTitle);
              if (!started) {
                return;
              }
              onOpenChatLobby(chatId);
              onTabChange("chats");
              onLobbyOpened(title, gameTitle);
            }}
          />
        ) : (
          <ConvoCadeEmptyState />
        )}
      </main>
    </section>
  );
}
