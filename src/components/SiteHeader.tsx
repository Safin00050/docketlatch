"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LogIn, ShieldCheck } from "lucide-react";

interface SiteHeaderProps {
  primusLive: boolean;
}

export function SiteHeader({ primusLive }: SiteHeaderProps) {
  const [sessionLabel, setSessionLabel] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("docketlatchSessionLabel");
      if (saved) setSessionLabel(saved);
    } catch {
      // ignore storage errors
    }
  }, []);

  return (
    <header className="no-print sticky top-0 z-30 border-b border-violet-200/15 bg-[#0C081D]/75 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between flex-wrap gap-y-2 gap-x-2 px-3 py-2.5 sm:flex-nowrap sm:gap-3 sm:px-6 sm:py-3.5 lg:px-8">
        <Link href="/" className="flex items-center gap-2 sm:gap-3 group shrink-0">
          <img
            src="/docketlatch-logo.svg"
            alt="Docketlatch mark"
            width={38}
            height={38}
            className="h-8 w-8 sm:h-9 sm:w-9 shrink-0 rounded-xl transition-transform duration-300 group-hover:scale-105"
          />
          <div className="flex flex-col">
            <span className="font-display text-sm font-extrabold tracking-tight text-slate-50 sm:text-xl leading-none">
              Docketlatch
            </span>
            <span className="text-[11px] font-medium text-violet-300/85 mt-0.5 hidden sm:block">
              SEC Filing Provenance
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-violet-300/25 bg-[#17102F]/85 px-2 py-1 sm:px-3 sm:py-1.5 shadow-sm">
            <img
              src="/brand/primus-logo.svg"
              alt="Primus Labs"
              width={66}
              height={18}
              className="h-3 sm:h-4 w-auto object-contain"
            />
            <span className="h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)]" />
            <span className="text-[10px] sm:text-xs font-semibold text-slate-100 whitespace-nowrap">
              {primusLive ? "Live on Primus" : "Preview Mode"}
            </span>
          </div>

          <Link
            href="/login"
            className="inline-flex items-center gap-1 sm:gap-1.5 rounded-full border border-violet-300/30 bg-violet-500/15 px-2.5 py-1 sm:px-3.5 sm:py-1.5 text-[11px] sm:text-xs font-semibold text-violet-100 transition hover:bg-violet-500/25 hover:border-violet-300/50 whitespace-nowrap"
          >
            {sessionLabel ? (
              <>
                <ShieldCheck className="h-3.5 w-3.5 text-violet-300" />
                <span className="max-w-[110px] truncate">{sessionLabel}</span>
              </>
            ) : (
              <>
                <LogIn className="hidden sm:inline-block h-3.5 w-3.5 text-violet-300" />
                <span>Sign In</span>
              </>
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}
