import { Gamepad2 } from "lucide-react";

export default function ConvoCadeEmptyState() {
  return (
    <div className="z-10 flex h-full flex-col items-center justify-center p-10 text-center">
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-full border border-app bg-panel-soft shadow-[0_18px_44px_rgba(2,6,23,0.12)]">
        <Gamepad2 className="h-6 w-6 text-[var(--app-accent)]" />
      </div>
      <h3 className="text-lg font-semibold text-app">Pick a game</h3>
    </div>
  );
}
