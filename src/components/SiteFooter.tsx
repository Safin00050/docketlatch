import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="no-print mt-auto border-t border-violet-200/15 bg-[#090616]/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-7 sm:flex-row sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-start">
          <Link href="/" className="flex items-center gap-2.5">
            <img
              src="/docketlatch-logo.svg"
              alt="Docketlatch"
              width={28}
              height={28}
              className="h-7 w-7 rounded-lg"
            />
            <span className="font-display text-base font-bold text-slate-100">
              Docketlatch
            </span>
          </Link>
          <span className="text-slate-500 text-xs">Powered by</span>
          <img
            src="/brand/primus-logo.svg"
            alt="Primus Labs"
            width={82}
            height={22}
            className="h-5 w-auto object-contain"
          />
        </div>

        <div className="flex items-center gap-3">
          <a
            href="https://medium.com/@primuslabs"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Primus Labs on Medium"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-violet-200/15 bg-white/5 transition hover:border-violet-300/40 hover:bg-violet-500/15"
          >
            <img src="/social/medium.svg" alt="Medium" width={18} height={18} className="h-4 w-4 brightness-0 invert opacity-85" />
          </a>
          <a
            href="https://discord.com/invite/pdrNxRrApX"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Primus Labs on Discord"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-violet-200/15 bg-white/5 transition hover:border-violet-300/40 hover:bg-violet-500/15"
          >
            <img src="/social/discord.svg" alt="Discord" width={18} height={18} className="h-4 w-4 brightness-0 invert opacity-85" />
          </a>
          <a
            href="https://x.com/primus_labs"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Primus Labs on X"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-violet-200/15 bg-white/5 transition hover:border-violet-300/40 hover:bg-violet-500/15"
          >
            <img src="/social/x.svg" alt="X" width={18} height={18} className="h-4 w-4 brightness-0 invert opacity-85" />
          </a>
        </div>
      </div>
    </footer>
  );
}
