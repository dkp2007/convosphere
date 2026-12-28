import { lazy, Suspense } from "react";
import { Loader2 } from "lucide-react";
import type { ConvoCadePlayMode } from "../../components/convocade/ConvoCadeDetail";
import type { AppTheme, ChatSummary, TabType, UserProfile } from "../../lib/appTypes";

const ConvoCadePanel = lazy(() => import("../../components/convocade/ConvoCadePanel"));

type FeaturesTabProps = {
  chats: ChatSummary[];
  user: UserProfile;
  theme: AppTheme;
  selectedGameId: string | null;
  minimizedGameIds: string[];
  requestedPlayMode: ConvoCadePlayMode | null;
  showLegacyPanel: boolean;
  onTabChange: (tab: TabType) => void;
  onSelectedGameChange: (gameId: string | null) => void;
  onMinimizedGameIdsChange: (gameIds: string[]) => void;
  onOpenChatLobby: (chatId: string) => void;
  onChallengeLobby: (
    chatId: string,
    gameId: string,
    title: string,
    gameTitle: string
  ) => Promise<boolean>;
  onLobbyOpened: (title: string, gameTitle: string) => void;
  onOpenLegacyLobby: (chatId: string, title: string, gameTitle: string) => void;
};

export default function FeaturesTab({
  chats,
  user,
  selectedGameId,
  minimizedGameIds,
  requestedPlayMode,
  onTabChange,
  onSelectedGameChange,
  onMinimizedGameIdsChange,
  onOpenChatLobby,
  onChallengeLobby,
  onLobbyOpened,
}: FeaturesTabProps) {
  return (
    <Suspense
      fallback={
        <div className="flex h-full items-center justify-center bg-background text-muted">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      }
    >
      <ConvoCadePanel
        chats={chats}
        user={user}
        selectedGameId={selectedGameId}
        minimizedGameIds={minimizedGameIds}
        requestedPlayMode={requestedPlayMode}
        onOpenChatLobby={onOpenChatLobby}
        onChallengeLobby={onChallengeLobby}
        onTabChange={onTabChange}
        onSelectedGameChange={onSelectedGameChange}
        onMinimizedGameIdsChange={onMinimizedGameIdsChange}
        onLobbyOpened={onLobbyOpened}
      />
    </Suspense>
  );
}
