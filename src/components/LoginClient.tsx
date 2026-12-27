"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  ShieldCheck,
  Wallet,
} from "lucide-react";

type WalletOption = {
  id: string;
  name: string;
  logo: string;
  downloadUrl: string;
  platformHint: string;
};

const WALLETS: WalletOption[] = [
  {
    id: "metamask",
    name: "MetaMask",
    logo: "/wallets/metamask.svg",
    downloadUrl: "https://metamask.io/download/",
    platformHint: "Browser & Mobile",
  },
  {
    id: "rabby",
    name: "Rabby Wallet",
    logo: "/wallets/rabby.svg",
    downloadUrl: "https://rabby.io/",
    platformHint: "Desktop & Mobile",
  },
  {
    id: "coinbase",
    name: "Coinbase Wallet",
    logo: "/wallets/coinbase.png",
    downloadUrl: "https://www.coinbase.com/wallet/downloads",
    platformHint: "Extension & App",
  },
  {
    id: "bitget",
    name: "Bitget Wallet",
    logo: "/wallets/bitget.png",
    downloadUrl: "https://web3.bitget.com/en/wallet-download",
    platformHint: "Chrome & Mobile",
  },
  {
    id: "trust",
    name: "Trust Wallet",
    logo: "/wallets/trust.png",
    downloadUrl: "https://trustwallet.com/download",
    platformHint: "Extension & Mobile",
  },
];

type SocialMethod = "discord" | "gmail" | "x";

export function LoginClient() {
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [missingWallet, setMissingWallet] = useState<WalletOption | null>(null);
  const [activeSocial, setActiveSocial] = useState<SocialMethod>("discord");
  const [handleInput, setHandleInput] = useState("");
  const [connectedLabel, setConnectedLabel] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage.getItem("docketlatchSessionLabel");
    } catch {
      return null;
    }
  });

  const saveSession = (label: string) => {
    setConnectedLabel(label);
    try {
      window.localStorage.setItem("docketlatchSessionLabel", label);
    } catch {
      // ignore
    }
  };

  const handleWalletConnect = async (wallet: WalletOption) => {
    setMissingWallet(null);
    const eth = (window as unknown as {
      ethereum?: { request: (args: { method: string }) => Promise<string[]> };
    }).ethereum;

    if (!eth) {
      setMissingWallet(wallet);
      setStatusMessage(
        `${wallet.name} was not detected on this device. Install it below for phone or desktop, or continue with a handle session.`
      );
      return;
    }

    try {
      const accounts = await eth.request({ method: "eth_requestAccounts" });
      const addr = accounts[0];
      if (addr) {
        const short = `${addr.slice(0, 6)}...${addr.slice(-4)}`;
        saveSession(`${wallet.name} ${short}`);
        setStatusMessage(`Connected ${wallet.name} account ${short} for receipt attribution.`);
      }
    } catch {
      setStatusMessage(`${wallet.name} connection request was dismissed.`);
    }
  };

  const handleSocialSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = handleInput.trim();
    if (!cleaned) return;
    const prefix =
      activeSocial === "discord" ? "Discord" : activeSocial === "gmail" ? "Gmail" : "X";
    const label = `${prefix} ${cleaned}`;
    saveSession(label);
    setStatusMessage(`Active session set to ${label}. Receipts you seal will carry this analyst attribution.`);
    setHandleInput("");
  };

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-8 pb-16 sm:px-6">
      <div className="mb-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full border border-violet-200/20 bg-[#100B24]/80 px-4 py-2 text-xs font-semibold text-violet-200 transition hover:border-violet-300/45"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Filing Workbench</span>
        </Link>
      </div>

      <div className="aurora-glass-strong rounded-3xl p-6 sm:p-9">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-violet-300/30 bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-200 mb-3">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Analyst Session & Wallet Attribution</span>
          </div>
          <h1 className="font-display text-2xl font-extrabold text-slate-50 sm:text-4xl">
            Connect a wallet or analyst handle
          </h1>
          <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
            Attach your Web3 wallet address or public handle to sealed SEC filing provenance receipts. No OAuth secrets or private keys are ever requested.
          </p>
        </div>

        {connectedLabel && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-400/35 bg-violet-500/15 px-4 py-3.5">
            <div className="flex items-center gap-2.5 text-sm font-semibold text-violet-100">
              <CheckCircle2 className="h-4 w-4 text-violet-300 shrink-0" />
              <span>Signed in as {connectedLabel}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setConnectedLabel(null);
                try {
                  window.localStorage.removeItem("docketlatchSessionLabel");
                } catch {
                  // ignore
                }
              }}
              className="text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        )}

        {statusMessage && (
          <div className="mt-4 rounded-2xl border border-fuchsia-300/30 bg-fuchsia-500/12 px-4 py-3 text-xs text-fuchsia-100">
            <p>{statusMessage}</p>
            {missingWallet && (
              <a
                href={missingWallet.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1.5 font-bold text-violet-300 hover:text-violet-200"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Install {missingWallet.name} for Phone or PC</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        )}

        {/* Web3 Wallets Section */}
        <section className="mt-8">
          <div className="flex items-center gap-2 mb-3.5">
            <Wallet className="h-4 w-4 text-violet-300" />
            <h2 className="font-display text-lg font-bold text-slate-100">
              Web3 Wallets
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {WALLETS.map((wallet) => (
              <div
                key={wallet.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-violet-200/15 bg-[#0F0A20]/85 p-3.5 transition hover:border-violet-300/40"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/95 p-2 shadow">
                    <img
                      src={wallet.logo}
                      alt={`${wallet.name} logo`}
                      width={26}
                      height={26}
                      className="h-6 w-6 object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-50 truncate">
                      {wallet.name}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {wallet.platformHint}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleWalletConnect(wallet)}
                    className="rounded-xl bg-violet-500/20 border border-violet-300/35 px-3 py-1.5 text-xs font-bold text-violet-100 transition hover:bg-violet-500/30 cursor-pointer"
                  >
                    Connect
                  </button>
                  <a
                    href={wallet.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Download ${wallet.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition hover:border-fuchsia-300/40 hover:text-fuchsia-200"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Direct Handle Session (Discord, Gmail, X) */}
        <section className="mt-8 border-t border-violet-200/15 pt-7">
          <h2 className="font-display text-lg font-bold text-slate-100 mb-3.5">
            Direct Analyst Handle Sign In
          </h2>

          <div className="flex flex-wrap gap-2.5 mb-4">
            {(
              [
                { id: "discord", label: "Discord", icon: "/social/discord.svg", placeholder: "Enter Discord username (e.g. safin.research)" },
                { id: "gmail", label: "Gmail", icon: "/social/gmail.svg", placeholder: "Enter Gmail address (e.g. analyst@gmail.com)" },
                { id: "x", label: "X Handle", icon: "/social/x.svg", placeholder: "Enter X handle (e.g. @safin)" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setActiveSocial(opt.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                  activeSocial === opt.id
                    ? "aurora-pill-active text-white"
                    : "border border-violet-200/15 bg-white/5 text-slate-200 hover:bg-white/10"
                }`}
              >
                <img
                  src={opt.icon}
                  alt={opt.label}
                  width={16}
                  height={16}
                  className="h-4 w-4 object-contain"
                />
                <span>{opt.label}</span>
              </button>
            ))}
          </div>

          <form onSubmit={handleSocialSubmit} className="flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={handleInput}
              onChange={(e) => setHandleInput(e.target.value)}
              placeholder={
                activeSocial === "discord"
                  ? "Enter Discord username"
                  : activeSocial === "gmail"
                  ? "Enter Gmail address"
                  : "Enter X handle starting with @"
              }
              className="flex-1 rounded-xl border border-violet-200/20 bg-[#0E0A20]/85 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-400 focus:border-violet-400/60 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-gradient-to-r from-violet-400 to-fuchsia-400 px-6 py-3 text-sm font-extrabold text-slate-950 transition hover:brightness-110 cursor-pointer shrink-0"
            >
              Continue Session
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
