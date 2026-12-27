import { motion } from "framer-motion";
import BrandMark from "./BrandMark";
import { useThemeContext } from "../contexts/ThemeContext";

type WelcomeScreenProps = {
  onChoice: (mode: "login" | "signup") => void;
  reducedMotion: boolean;
};

const features = [
  ["Chat and call", "Messages, groups, voice and video."],
  ["Share moments", "Photo, video and text stories."],
  ["Play together", "Chess, Word Clash and more."],
] as const;

export default function WelcomeScreen({ onChoice, reducedMotion }: WelcomeScreenProps) {
  const { theme } = useThemeContext();
  const isDark = theme === "dark";
  const transition = {
    duration: reducedMotion ? 0 : 0.25,
    ease: [0.22, 1, 0.36, 1] as const,
  };

  return (
    <motion.main
      data-intro-screen
      initial={{ opacity: 0, y: reducedMotion ? 0 : 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reducedMotion ? 0 : -12 }}
      transition={transition}
      className={isDark ? "min-h-[100dvh] bg-[#0f1724] text-[#f1f5f9]" : "min-h-[100dvh] bg-[#F1E6D2] text-[#1F2733]"}
    >
      <div className="mx-auto flex min-h-[100dvh] w-full max-w-[1120px] flex-col px-6 py-7 sm:px-8 lg:px-10">
        <header className="flex items-center gap-3">
          <BrandMark size="sm" className="h-10 w-10" imageClassName="h-full w-full" />
          <span className={isDark ? "font-display text-xl font-semibold text-[#f1f5f9]" : "font-display text-xl font-semibold text-[#1F2733]"}>
            ConvoSphere
          </span>
        </header>

        <section className="grid flex-1 items-center gap-12 py-10 lg:grid-cols-[minmax(0,1fr)_440px] lg:gap-16">
          <div className="max-w-[620px]">
            <h1 className={isDark ? "font-display text-[40px] font-semibold leading-[1.04] tracking-[-0.04em] text-[#f1f5f9] sm:text-[52px] lg:text-[64px]" : "font-display text-[40px] font-semibold leading-[1.04] tracking-[-0.04em] text-[#1F2733] sm:text-[52px] lg:text-[64px]"}>
              Private conversations, in sync.
            </h1>
            <p className={isDark ? "mt-6 max-w-lg text-base leading-7 text-[#a7b3c4] sm:text-lg" : "mt-6 max-w-lg text-base leading-7 text-[#4A5260] sm:text-lg"}>
              One place to chat, call and play with your people. Free to use.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => onChoice("signup")}
                className="inline-flex h-[52px] items-center justify-center rounded-[14px] bg-[#B93A24] px-6 text-sm font-semibold text-white transition hover:bg-[#a83220] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B93A24]"
              >
                Create account
              </button>
              <button
                type="button"
                onClick={() => onChoice("login")}
                className={isDark ? "inline-flex h-[52px] items-center justify-center rounded-[14px] border border-[#31435c] bg-transparent px-6 text-sm font-semibold text-[#f1f5f9] transition hover:bg-[#182638] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff7d93]" : "inline-flex h-[52px] items-center justify-center rounded-[14px] border border-[#E2D3B8] bg-transparent px-6 text-sm font-semibold text-[#1F2733] transition hover:bg-[#FFFDF7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B93A24]"}
              >
                Log in
              </button>
            </div>

            <div className="mt-12 grid gap-6 sm:grid-cols-3 sm:gap-5">
              {features.map(([title, description]) => (
                <div key={title}>
                  <h2 className={isDark ? "font-display text-base font-semibold text-[#f1f5f9]" : "font-display text-base font-semibold text-[#1F2733]"}>{title}</h2>
                  <p className={isDark ? "mt-2 text-sm leading-5 text-[#a7b3c4]" : "mt-2 text-sm leading-5 text-[#4A5260]"}>{description}</p>
                </div>
              ))}
            </div>
          </div>

          <div aria-hidden="true" className={isDark ? "mx-auto w-full max-w-[440px] rounded-[28px] border border-[#31435c] bg-[#182638] p-5 shadow-[0_24px_64px_rgba(0,0,0,0.24)]" : "mx-auto w-full max-w-[440px] rounded-[28px] border border-[#E2D3B8] bg-[#FFFDF7] p-5 shadow-[0_24px_64px_rgba(86,60,31,0.12)]"}>
            <div className={isDark ? "flex items-center gap-3 border-b border-[#31435c] pb-4" : "flex items-center gap-3 border-b border-[#E2D3B8] pb-4"}>
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#B93A24] text-sm font-semibold text-white">W</div>
              <div>
                <p className={isDark ? "font-display text-base font-semibold text-[#f1f5f9]" : "font-display text-base font-semibold text-[#1F2733]"}>Weekend plan</p>
                <p className={isDark ? "mt-0.5 text-xs text-[#a7b3c4]" : "mt-0.5 text-xs text-[#4A5260]"}>4 people</p>
              </div>
            </div>

            <div className="space-y-3 py-5">
              <p className={isDark ? "w-fit max-w-[82%] rounded-[16px] rounded-tl-sm bg-[#24344a] px-4 py-3 text-sm leading-5 text-[#f1f5f9]" : "w-fit max-w-[82%] rounded-[16px] rounded-tl-sm bg-[#F4EBDA] px-4 py-3 text-sm leading-5 text-[#1F2733]"}>Movie night on Saturday?</p>
              <p className="ml-auto w-fit max-w-[82%] rounded-[16px] rounded-tr-sm bg-[#1F2733] px-4 py-3 text-sm leading-5 text-white">Yes! I&apos;ll bring snacks.</p>
              <p className={isDark ? "w-fit max-w-[82%] rounded-[16px] rounded-tl-sm bg-[#24344a] px-4 py-3 text-sm leading-5 text-[#f1f5f9]" : "w-fit max-w-[82%] rounded-[16px] rounded-tl-sm bg-[#F4EBDA] px-4 py-3 text-sm leading-5 text-[#1F2733]"}>Chess while we wait for the others?</p>
              <p className="ml-auto w-fit max-w-[82%] rounded-[16px] rounded-tr-sm bg-[#1F2733] px-4 py-3 text-sm leading-5 text-white">You&apos;re on.</p>
            </div>
          </div>
        </section>

        <footer className={isDark ? "flex items-center justify-center gap-3 border-t border-[#31435c] pt-5 text-xs text-[#a7b3c4]" : "flex items-center justify-center gap-3 border-t border-[#E2D3B8] pt-5 text-xs text-[#4A5260]"}>
          <a href="/terms-of-service.html" target="_blank" rel="noreferrer" className="transition hover:text-[#B93A24] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B93A24]">Terms</a>
          <span aria-hidden="true">·</span>
          <a href="/privacy-policy.html" target="_blank" rel="noreferrer" className="transition hover:text-[#B93A24] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B93A24]">Privacy</a>
        </footer>
      </div>
    </motion.main>
  );
}
