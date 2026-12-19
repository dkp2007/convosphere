import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Gamepad2, Lock, MessageSquare, Radio, Sparkles, Video, Zap } from "lucide-react";
import BrandMark from "./BrandMark";
import { APP_MOTTO, APP_NAME } from "../lib/brand";

const INTRO_DURATION_MS = 3800;

export function WelcomeScreen({ onComplete }: { onComplete: () => void }) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const startTime = Date.now();
    const interval = window.setInterval(() => {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(100, Math.round((elapsed / INTRO_DURATION_MS) * 100));
      setProgress(pct);
      if (elapsed >= INTRO_DURATION_MS) {
        window.clearInterval(interval);
        onComplete();
      }
    }, 30);

    return () => window.clearInterval(interval);
  }, [onComplete]);

  return (
    <motion.main
      data-intro-screen
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 0.98, filter: "blur(6px)" }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-50 flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden bg-[#070b12] px-6 text-white select-none"
    >
      {/* Cosmic background ambient lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_40%,rgba(49,90,134,0.18),rgba(223,86,56,0.12)_45%,transparent_75%)]"
      />

      {/* Floating subtle background watermark outlines (like Akshal's faint background geometry) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden opacity-[0.07]">
        <MessageSquare className="absolute top-[12%] left-[10%] h-24 w-24 -rotate-12 stroke-[1]" />
        <Lock className="absolute top-[18%] right-[14%] h-20 w-20 rotate-12 stroke-[1]" />
        <Gamepad2 className="absolute bottom-[16%] left-[12%] h-24 w-24 rotate-6 stroke-[1]" />
        <Radio className="absolute bottom-[20%] right-[12%] h-24 w-24 -rotate-6 stroke-[1]" />
        <Sparkles className="absolute top-[48%] left-[6%] h-14 w-14 stroke-[1]" />
        <Video className="absolute top-[42%] right-[8%] h-16 w-16 stroke-[1]" />
      </div>

      <div className="relative z-10 flex w-full max-w-xl flex-col items-center text-center">
        {/* Glowing Circular Logo Emblem (Akshal Style) */}
        <motion.div
          initial={{ scale: 0.55, opacity: 0, y: 16 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="relative mb-7 flex h-32 w-32 items-center justify-center"
        >
          {/* Animated Neon Glowing Aura Rings */}
          <motion.div
            aria-hidden="true"
            className="absolute inset-[-14%] rounded-full bg-[radial-gradient(circle,rgba(56,189,248,0.35),rgba(255,92,119,0.2),transparent_70%)] blur-xl"
            animate={{ scale: [0.92, 1.12, 0.92], opacity: [0.5, 0.9, 0.5] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          />

          {/* Badge Outer Glass Disc with Neon Border */}
          <div className="relative flex h-full w-full items-center justify-center rounded-full border-2 border-cyan-400/40 bg-gradient-to-b from-[#131d2e] to-[#0a0f1a] p-4 shadow-[0_0_35px_rgba(56,189,248,0.3),inset_0_1px_1px_rgba(255,255,255,0.2)]">
            <motion.div
              animate={{ y: [0, -3, 0] }}
              transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut" }}
              className="flex h-full w-full items-center justify-center"
            >
              <BrandMark size="lg" className="h-20 w-20" imageClassName="h-full w-full object-contain drop-shadow-[0_10px_20px_rgba(0,0,0,0.4)]" />
            </motion.div>
          </div>
        </motion.div>

        {/* Large Bold Capitalized Wordmark */}
        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="font-display text-3xl font-black uppercase tracking-[0.24em] text-white sm:text-4xl"
        >
          {APP_NAME}
        </motion.h1>

        {/* Hero Headline with Gradient Accent */}
        <motion.h2
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="mt-4 text-xl font-bold tracking-normal sm:text-2xl text-slate-100"
        >
          Speak freely, <span className="bg-gradient-to-r from-[#38bdf8] via-[#ff5c77] to-[#fbbf24] bg-clip-text text-transparent">connect deeply</span>
        </motion.h2>

        {/* Subtitle */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.65, duration: 0.5 }}
          className="mt-2 max-w-md text-xs font-normal leading-relaxed text-slate-400 sm:text-sm"
        >
          {APP_MOTTO}
        </motion.p>

        {/* Akshal-style Feature Pills / Badges */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.85, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="mt-6 flex flex-wrap items-center justify-center gap-2.5"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-700/60 bg-slate-900/60 px-3.5 py-1.5 text-xs text-slate-300 backdrop-blur-md shadow-sm">
            <Lock className="h-3.5 w-3.5 text-emerald-400" />
            <span>End-to-end encrypted</span>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-700/60 bg-slate-900/60 px-3.5 py-1.5 text-xs text-slate-300 backdrop-blur-md shadow-sm">
            <Zap className="h-3.5 w-3.5 text-cyan-400" />
            <span>Real-time & ultra fast</span>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-700/60 bg-slate-900/60 px-3.5 py-1.5 text-xs text-slate-300 backdrop-blur-md shadow-sm">
            <Gamepad2 className="h-3.5 w-3.5 text-rose-400" />
            <span>ConvoCade & media sync</span>
          </div>
        </motion.div>

        {/* Glowing Progress Bar at Bottom */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 1, duration: 0.4 }}
          className="mt-8 flex flex-col items-center gap-2"
        >
          <div className="h-1.5 w-48 overflow-hidden rounded-full border border-slate-800 bg-slate-900 shadow-inner">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-[#df5638] via-[#a855f7] to-[#38bdf8] shadow-[0_0_14px_rgba(56,189,248,0.7)]"
              style={{ width: `${progress}%` }}
              transition={{ ease: "linear" }}
            />
          </div>
        </motion.div>
      </div>
    </motion.main>
  );
}

export default WelcomeScreen;
