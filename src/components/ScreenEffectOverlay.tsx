import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { ScreenEffectType } from "../lib/appTypes";

const palettes: Record<ScreenEffectType, string[]> = {
  birthday: ["#ffd166", "#ff7b7b", "#7bdff2", "#cdb4db"],
  congrats: ["#7ef9ff", "#9effa1", "#ffffff", "#ffd166"],
  lfg: ["#ff3d81", "#7ef9ff", "#8cff66", "#ffffff"],
};

export default function ScreenEffectOverlay({ effect }: { effect: ScreenEffectType | null }) {
  return (
    <AnimatePresence>
      {effect ? (
        <motion.div
          key={effect}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="pointer-events-none fixed inset-0 z-[120] overflow-hidden"
        >
          {Array.from({ length: effect === "lfg" ? 16 : 28 }).map((_, index) => (
            <motion.div
              key={`${effect}-${index}`}
              initial={{
                opacity: 0,
                x: `${(index / 28) * 100}%`,
                y: effect === "lfg" ? "110%" : "-10%",
                scale: 0.7,
                rotate: 0,
              }}
              animate={{
                opacity: [0, 1, 1, 0],
                x:
                  effect === "lfg"
                    ? [`${(index / 16) * 100}%`, `${((index + 4) / 16) * 100}%`]
                    : `${((index * 13) % 100)}%`,
                y: effect === "lfg" ? ["110%", "-10%"] : ["-10%", "110%"],
                rotate: effect === "birthday" ? 360 : effect === "congrats" ? 220 : 16,
                scale: effect === "birthday" ? [0.4, 1.1, 0.8] : [0.6, 1, 0.7],
              }}
              transition={{
                duration: effect === "lfg" ? 1.1 : 2.8,
                repeat: effect === "lfg" ? 2 : 0,
                delay: index * 0.04,
                ease: "easeOut",
              }}
              className="absolute"
              style={{
                left: `${(index * 19) % 100}%`,
                top: effect === "lfg" ? "100%" : "-5%",
              }}
            >
              <div
                className={effect === "birthday" ? "h-6 w-4 rounded-full" : effect === "congrats" ? "h-4 w-4 rounded-sm" : "h-28 w-1 rounded-full"}
                style={{
                  background:
                    effect === "lfg"
                      ? `linear-gradient(180deg, transparent, ${palettes[effect][index % palettes[effect].length]})`
                      : palettes[effect][index % palettes[effect].length],
                  boxShadow: `0 0 24px ${palettes[effect][index % palettes[effect].length]}`,
                }}
              />
            </motion.div>
          ))}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
