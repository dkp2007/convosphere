import { motion } from "framer-motion";
import BrandMark from "./BrandMark";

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
      className="min-h-[100dvh] bg-background text-foreground"
    >
      <div className="mx-auto flex min-h-[100dvh] w-full max-w-[1120px] flex-col px-6 py-7 sm:px-8 lg:px-10">
        <header className="flex items-center gap-3">
          <BrandMark size="sm" className="h-10 w-10" imageClassName="h-full w-full" />
          <span className="font-display text-xl font-semibold text-foreground">
            ConvoSphere
          </span>
        </header>

        <section className="grid flex-1 items-center gap-12 py-10 lg:grid-cols-[minmax(0,1fr)_440px] lg:gap-16">
          <div className="max-w-[620px]">
            <h1 className="font-display text-[40px] font-semibold leading-[1.04] tracking-[-0.04em] text-foreground sm:text-[52px] lg:text-[64px]">
              Private conversations, in sync.
            </h1>
            <p className="mt-6 max-w-lg text-base leading-7 text-muted sm:text-lg">
              One place to chat, call and play with your people. Free to use.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => onChoice("signup")}
                className="inline-flex h-[52px] items-center justify-center rounded-[14px] bg-primary px-6 text-sm font-semibold text-primary-foreground transition-[transform,opacity] hover:opacity-92"
              >
                Create account
              </button>
              <button
                type="button"
                onClick={() => onChoice("login")}
                className="inline-flex h-[52px] items-center justify-center rounded-[14px] border border-border bg-surface px-6 text-sm font-semibold text-foreground transition-[transform,opacity] hover:opacity-88"
              >
                Log in
              </button>
            </div>

            <div className="mt-12 grid gap-6 sm:grid-cols-3 sm:gap-5">
              {features.map(([title, description]) => (
                <div key={title}>
                  <h2 className="font-display text-base font-semibold text-foreground">{title}</h2>
                  <p className="mt-2 text-sm leading-5 text-muted">{description}</p>
                </div>
              ))}
            </div>
          </div>

          <div aria-hidden="true" className="mx-auto w-full max-w-[440px] rounded-[28px] border border-border bg-surface p-5 shadow-[var(--app-shadow)]">
            <div className="flex items-center gap-3 border-b border-border pb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">W</div>
              <div>
                <p className="font-display text-base font-semibold text-foreground">Weekend plan</p>
                <p className="mt-0.5 text-xs text-muted">4 people</p>
              </div>
            </div>

            <div className="space-y-3 py-5">
              <p className="w-fit max-w-[82%] rounded-[16px] rounded-tl-sm bg-raised px-4 py-3 text-sm leading-5 text-foreground">Movie night on Saturday?</p>
              <p className="ml-auto w-fit max-w-[82%] rounded-[16px] rounded-tr-sm bg-primary px-4 py-3 text-sm leading-5 text-primary-foreground">Yes! I&apos;ll bring snacks.</p>
              <p className="w-fit max-w-[82%] rounded-[16px] rounded-tl-sm bg-raised px-4 py-3 text-sm leading-5 text-foreground">Chess while we wait for the others?</p>
              <p className="ml-auto w-fit max-w-[82%] rounded-[16px] rounded-tr-sm bg-primary px-4 py-3 text-sm leading-5 text-primary-foreground">You&apos;re on.</p>
            </div>
          </div>
        </section>

        <footer className="flex items-center justify-center gap-3 border-t border-border pt-5 text-xs text-muted">
          <a href="/terms-of-service.html" target="_blank" rel="noreferrer" className="transition-opacity hover:text-primary hover:opacity-85">Terms</a>
          <span aria-hidden="true">·</span>
          <a href="/privacy-policy.html" target="_blank" rel="noreferrer" className="transition-opacity hover:text-primary hover:opacity-85">Privacy</a>
        </footer>
      </div>
    </motion.main>
  );
}
