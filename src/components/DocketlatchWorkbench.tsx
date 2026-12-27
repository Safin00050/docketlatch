"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileCheck2,
  FileText,
  GitCompareArrows,
  Loader2,
  Printer,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { formatCompactUsd, formatPercent } from "@/lib/sanitize";
import type {
  CompanyDossier,
  FeaturedCompany,
  LedgerEntry,
  SignedDocketlatchReceipt,
} from "@/lib/types";

interface DocketlatchWorkbenchProps {
  initialDossier: CompanyDossier;
  initialCompareRight: CompanyDossier;
  featuredCompanies: FeaturedCompany[];
  initialLedger: LedgerEntry[];
  primusLive: boolean;
}

type ModuleTab = "dossier" | "compare" | "citations";

type SearchHit = {
  cik: string;
  ticker: string;
  title: string;
};

export function DocketlatchWorkbench({
  initialDossier,
  initialCompareRight,
  featuredCompanies,
  initialLedger,
  primusLive,
}: DocketlatchWorkbenchProps) {
  const [activeTab, setActiveTab] = useState<ModuleTab>("dossier");
  const [dossier, setDossier] = useState<CompanyDossier>(initialDossier);
  const [loadingCompany, setLoadingCompany] = useState(false);
  const [companyError, setCompanyError] = useState<string | null>(null);

  // Live SEC search
  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);

  // Sealing single filing receipt
  const [sealingSingle, setSealingSingle] = useState(false);
  const [lastReceipt, setLastReceipt] = useState<SignedDocketlatchReceipt | null>(null);
  const [sealError, setSealError] = useState<string | null>(null);

  // Compare tab state
  const [leftTicker, setLeftTicker] = useState(initialDossier.ticker);
  const [rightTicker, setRightTicker] = useState(initialCompareRight.ticker);
  const [leftDossier, setLeftDossier] = useState<CompanyDossier>(initialDossier);
  const [rightDossier, setRightDossier] = useState<CompanyDossier>(initialCompareRight);
  const [loadingCompare, setLoadingCompare] = useState(false);
  const [sealingCompare, setSealingCompare] = useState(false);
  const [compareReceipt, setCompareReceipt] = useState<SignedDocketlatchReceipt | null>(null);

  // Ledger & copy feedback
  const [ledger, setLedger] = useState<LedgerEntry[]>(initialLedger);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const getActorLabel = () => {
    try {
      return window.localStorage.getItem("docketlatchSessionLabel") || "Public Analyst Session";
    } catch {
      return "Public Analyst Session";
    }
  };

  const refreshLedger = useCallback(async () => {
    try {
      const res = await fetch("/api/ledger", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { entries: LedgerEntry[] };
        setLedger(data.entries ?? []);
      }
    } catch {
      // ignore
    }
  }, []);

  const loadCompany = useCallback(async (tickerOrCik: string) => {
    setLoadingCompany(true);
    setCompanyError(null);
    setSearchResults([]);
    try {
      const res = await fetch(`/api/company?ticker=${encodeURIComponent(tickerOrCik)}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as { dossier?: CompanyDossier; error?: string };
      if (!res.ok || !data.dossier) {
        throw new Error(data.error || "Unable to load company filings.");
      }
      setDossier(data.dossier);
      setLastReceipt(null);
    } catch (err) {
      setCompanyError(err instanceof Error ? err.message : "Unable to load company filings.");
    } finally {
      setLoadingCompany(false);
    }
  }, []);

  // Debounced SEC directory search
  useEffect(() => {
    const q = searchText.trim();
    if (q.length < 2) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/company?q=${encodeURIComponent(q)}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = (await res.json()) as { matches?: SearchHit[] };
          setSearchResults(data.matches ?? []);
        }
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 260);
    return () => clearTimeout(timer);
  }, [searchText]);

  const handleSealSingle = async () => {
    setSealingSingle(true);
    setSealError(null);
    try {
      const res = await fetch("/api/attest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticker: dossier.ticker,
          cik: dossier.cik,
          actorLabel: getActorLabel(),
        }),
      });
      const data = (await res.json()) as {
        receipt?: SignedDocketlatchReceipt;
        error?: string;
      };
      if (!res.ok || !data.receipt) {
        throw new Error(data.error || "Failed to seal provenance receipt.");
      }
      setLastReceipt(data.receipt);
      await refreshLedger();
    } catch (err) {
      setSealError(err instanceof Error ? err.message : "Failed to seal provenance receipt.");
    } finally {
      setSealingSingle(false);
    }
  };

  const handleLoadComparison = async (lTicker: string, rTicker: string) => {
    setLoadingCompare(true);
    setCompareReceipt(null);
    try {
      const [resL, resR] = await Promise.all([
        fetch(`/api/company?ticker=${encodeURIComponent(lTicker)}`, { cache: "no-store" }),
        fetch(`/api/company?ticker=${encodeURIComponent(rTicker)}`, { cache: "no-store" }),
      ]);
      const dataL = (await resL.json()) as { dossier?: CompanyDossier };
      const dataR = (await resR.json()) as { dossier?: CompanyDossier };
      if (dataL.dossier) setLeftDossier(dataL.dossier);
      if (dataR.dossier) setRightDossier(dataR.dossier);
    } finally {
      setLoadingCompare(false);
    }
  };

  const handleSealComparison = async () => {
    setSealingCompare(true);
    try {
      const res = await fetch("/api/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leftTicker,
          rightTicker,
          actorLabel: getActorLabel(),
        }),
      });
      const data = (await res.json()) as {
        receipt?: SignedDocketlatchReceipt;
        left?: CompanyDossier;
        right?: CompanyDossier;
      };
      if (res.ok && data.receipt) {
        setCompareReceipt(data.receipt);
        if (data.left) setLeftDossier(data.left);
        if (data.right) setRightDossier(data.right);
        await refreshLedger();
      }
    } finally {
      setSealingCompare(false);
    }
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  // Financial chart scaling
  const maxRevenue = useMemo(() => {
    const vals = dossier.financials.history.map((h) => Math.max(h.revenue ?? 0, 0));
    return Math.max(...vals, 1);
  }, [dossier.financials.history]);

  // Audit & citation texts (zero dashes or underscores)
  const boardAuditMemo = useMemo(() => {
    const f = dossier.financials;
    const latest = dossier.latestAnnualFiling;
    return [
      `BOARD AUDIT PROVENANCE MEMORANDUM`,
      `Issuer: ${dossier.entityName} (${dossier.ticker}) | CIK ${dossier.cik}`,
      `Exchange: ${dossier.exchange} | Industry: ${dossier.sicDescription}`,
      `Latest Annual Filing: ${latest?.formDisplay ?? "Form 10K"} filed ${latest?.filingDateDisplay ?? "Recent"}`,
      `FY ${f.latestFiscalYear ?? "Latest"} Revenue: ${formatCompactUsd(f.revenue)} | Net Income: ${formatCompactUsd(f.netIncome)} | Net Margin: ${formatPercent(f.netMarginRatio)}`,
      `Total Assets: ${formatCompactUsd(f.totalAssets)} | Cash & Equivalents: ${formatCompactUsd(f.cashAndEquivalents)}`,
      `Source Registry: U.S. SEC EDGAR Live Submissions & XBRL Company Facts`,
      `Verification Engine: Docketlatch with Primus zkTLS (${primusLive ? "Live on Primus" : "Preview Mode"})`,
    ].join("\n");
  }, [dossier, primusLive]);

  const legalCitation = useMemo(() => {
    const latest = dossier.latestAnnualFiling;
    return `${dossier.entityName}, ${latest?.formDisplay ?? "Form 10K"} (Filed ${latest?.filingDateDisplay ?? "Recent"}), U.S. Securities and Exchange Commission EDGAR Filing System, CIK ${dossier.cik}, Accession ${latest?.accessionDisplay ?? "Verified"}. Retrieved via Docketlatch Provenance Workbench on ${dossier.fetchedAtDisplay}.`;
  }, [dossier]);

  const xbrlSnapshotJson = useMemo(() => {
    return JSON.stringify(
      {
        issuer: dossier.entityName,
        ticker: dossier.ticker,
        cik: dossier.cik,
        exchange: dossier.exchange,
        fiscalYear: dossier.financials.latestFiscalYear,
        revenueUsd: dossier.financials.revenue,
        netIncomeUsd: dossier.financials.netIncome,
        totalAssetsUsd: dossier.financials.totalAssets,
        cashUsd: dossier.financials.cashAndEquivalents,
        latestForm: dossier.latestAnnualFiling?.formDisplay ?? "Form 10K",
        latestFilingDate: dossier.latestAnnualFiling?.filingDateDisplay ?? "Recent",
        provenanceMode: primusLive ? "live" : "preview",
      },
      null,
      2
    );
  }, [dossier, primusLive]);

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-8 pb-16 sm:px-6 lg:px-8">
      {/* Hero Section */}
      <section className="mb-8">
        <div className="aurora-glass rounded-3xl p-6 sm:p-9 lg:p-10 relative overflow-hidden">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-violet-300/30 bg-violet-500/15 px-3.5 py-1 text-xs font-semibold tracking-wide text-violet-200 mb-4">
                <Sparkles className="h-3.5 w-3.5 text-violet-300" />
                <span>Verifiable U.S. SEC EDGAR Corporate Disclosure Workbench</span>
              </div>

              <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-50 sm:text-4xl lg:text-5xl leading-[1.1]">
                Cryptographic provenance for public company SEC filings
              </h1>

              <p className="mt-4 text-base text-slate-200/90 sm:text-lg leading-relaxed max-w-2xl">
                Inspect live Form 10K, Form 10Q, and Form 8K corporate disclosures directly from U.S. SEC EDGAR, compare multi year XBRL financials side by side, and seal tamper evident audit receipts with Primus zkTLS.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <div className="rounded-2xl border border-violet-200/15 bg-[#100B24]/80 px-4 py-3">
                <div className="text-[11px] font-medium uppercase tracking-wider text-violet-300/80">
                  Live Registry Feed
                </div>
                <div className="mt-0.5 text-sm font-bold text-slate-100">
                  SEC EDGAR XBRL v2
                </div>
              </div>
              <div className="rounded-2xl border border-fuchsia-200/15 bg-[#100B24]/80 px-4 py-3">
                <div className="text-[11px] font-medium uppercase tracking-wider text-fuchsia-300/80">
                  Integrity Proof
                </div>
                <div className="mt-0.5 text-sm font-bold text-slate-100">
                  SHA256 & Primus zkTLS
                </div>
              </div>
            </div>
          </div>

          {/* Featured 8 Iconic Companies Strip with Exact Official Logos */}
          <div className="mt-8">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-violet-200/85">
                Featured Public Filers
              </span>
              <span className="text-xs text-slate-300/80">
                Select any issuer to load live SEC EDGAR filings
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
              {featuredCompanies.map((comp) => {
                const isSelected = dossier.ticker === comp.ticker;
                return (
                  <button
                    key={comp.ticker}
                    type="button"
                    onClick={() => {
                      setActiveTab("dossier");
                      loadCompany(comp.ticker);
                    }}
                    className={`group flex flex-col items-center gap-2 rounded-2xl p-3 text-center transition-all duration-200 cursor-pointer ${
                      isSelected
                        ? "aurora-pill-active scale-[1.02]"
                        : "border border-violet-200/15 bg-[#110C26]/70 hover:border-violet-300/40 hover:bg-[#1B1338]/85"
                    }`}
                  >
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/95 p-2 shadow-md transition-transform duration-200 group-hover:scale-105">
                      <img
                        src={comp.logo}
                        alt={`${comp.shortName} official logo`}
                        width={28}
                        height={28}
                        className="h-7 w-7 object-contain"
                      />
                    </div>
                    <div className="min-w-0 w-full">
                      <div className="text-xs font-bold text-slate-50 truncate">
                        {comp.shortName}
                      </div>
                      <div className="font-mono-code text-[11px] font-semibold text-violet-300">
                        {comp.ticker}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Module Switcher Navigation */}
      <nav aria-label="Workbench modules" className="mb-6 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => setActiveTab("dossier")}
          className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
            activeTab === "dossier"
              ? "aurora-pill-active text-white"
              : "aurora-glass text-slate-200 hover:border-violet-300/35"
          }`}
        >
          <FileText className="h-4 w-4 text-violet-300" />
          <span>01 Filing Dossier</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("compare")}
          className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
            activeTab === "compare"
              ? "aurora-pill-active text-white"
              : "aurora-glass text-slate-200 hover:border-violet-300/35"
          }`}
        >
          <GitCompareArrows className="h-4 w-4 text-fuchsia-300" />
          <span>02 Compare Two Filers</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("citations")}
          className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
            activeTab === "citations"
              ? "aurora-pill-active text-white"
              : "aurora-glass text-slate-200 hover:border-violet-300/35"
          }`}
        >
          <Scale className="h-4 w-4 text-amber-300" />
          <span>03 Audit & Citations</span>
        </button>
      </nav>

      {/* MODULE 01: FILING DOSSIER */}
      {activeTab === "dossier" && (
        <section className="space-y-6">
          {/* Search Bar for ANY SEC Public Company */}
          <div className="aurora-glass rounded-2xl p-4 sm:p-5 relative z-20">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (searchText.trim()) loadCompany(searchText.trim());
              }}
              className="flex flex-col gap-3 sm:flex-row sm:items-center"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-violet-300/80" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Search any SEC public company by ticker or CIK (e.g. JPM, V, COST, 0000320193)"
                  className="w-full rounded-xl border border-violet-200/20 bg-[#0E0A20]/85 py-3 pl-10 pr-4 text-sm text-slate-100 placeholder:text-slate-400 focus:border-violet-400/60 focus:outline-none"
                />
                {searchResults.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-2 rounded-2xl border border-violet-300/25 bg-[#100B24]/95 p-2 shadow-2xl backdrop-blur-xl z-40">
                    {searchResults.map((hit) => (
                      <button
                        key={`${hit.cik}${hit.ticker}`}
                        type="button"
                        onClick={() => {
                          setSearchText("");
                          loadCompany(hit.ticker || hit.cik);
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition hover:bg-violet-500/15 cursor-pointer"
                      >
                        <span className="font-medium text-slate-100 truncate pr-3">
                          {hit.title}
                        </span>
                        <span className="font-mono-code text-xs font-semibold text-violet-300 shrink-0">
                          {hit.ticker} · CIK {hit.cik}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={loadingCompany}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-violet-500/20 transition hover:brightness-110 disabled:opacity-60 cursor-pointer shrink-0"
              >
                {loadingCompany || searching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                <span>Inspect Filer</span>
              </button>
            </form>

            {companyError && (
              <p className="mt-3 rounded-xl border border-rose-400/30 bg-rose-500/15 px-3.5 py-2 text-xs font-medium text-rose-200">
                {companyError}
              </p>
            )}
          </div>

          {/* Company Profile + Primary Seal Action */}
          <div className="aurora-glass-strong rounded-3xl p-6 sm:p-8">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/95 p-3 shadow-lg">
                  {dossier.logo ? (
                    <img
                      src={dossier.logo}
                      alt={`${dossier.displayName} logo`}
                      width={40}
                      height={40}
                      className="h-10 w-10 object-contain"
                    />
                  ) : (
                    <Building2 className="h-8 w-8 text-violet-300" />
                  )}
                </div>

                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="font-display text-2xl font-extrabold text-slate-50 sm:text-3xl">
                      {dossier.entityName}
                    </h2>
                    <span className="font-mono-code rounded-full border border-violet-300/35 bg-violet-500/20 px-3 py-0.5 text-xs font-bold text-violet-200">
                      {dossier.ticker}
                    </span>
                    <span className="rounded-full border border-fuchsia-300/30 bg-fuchsia-500/15 px-3 py-0.5 text-xs font-semibold text-fuchsia-200">
                      {dossier.exchange}
                    </span>
                  </div>

                  <p className="mt-1.5 text-sm text-slate-300">
                    {dossier.sicDescription} · Incorporated in {dossier.stateOfIncorporation} · Fiscal Year End {dossier.fiscalYearEnd}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 font-mono-code">
                    <span>CIK {dossier.cik}</span>
                    <span>SIC {dossier.sicCode}</span>
                    <span>Synced {dossier.fetchedAtDisplay}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:items-end shrink-0">
                <button
                  type="button"
                  onClick={handleSealSingle}
                  disabled={sealingSingle}
                  className="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-violet-400 via-fuchsia-400 to-fuchsia-400 px-6 py-3.5 text-sm font-extrabold text-slate-950 shadow-xl shadow-violet-500/25 transition hover:brightness-110 disabled:opacity-60 cursor-pointer"
                >
                  {sealingSingle ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-4 w-4" />
                  )}
                  <span>
                    {sealingSingle
                      ? "Sealing SEC Provenance Receipt..."
                      : "Seal Filing Provenance Receipt"}
                  </span>
                </button>
                <span className="text-[11px] text-slate-300/80">
                  {primusLive
                    ? "Generates live Primus zkTLS attestation & SHA256 receipt"
                    : "Seals SHA256 & HMAC receipt in Preview Mode"}
                </span>
              </div>
            </div>

            {sealError && (
              <div className="mt-4 rounded-xl border border-rose-400/30 bg-rose-500/15 px-4 py-2.5 text-xs text-rose-200">
                {sealError}
              </div>
            )}

            {lastReceipt && (
              <div className="mt-6 rounded-2xl border border-violet-400/40 bg-violet-500/12 p-4 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="h-5 w-5 text-violet-300 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-bold text-violet-100">
                        Provenance Receipt Sealed: {lastReceipt.payload.id}
                      </div>
                      <div className="mt-1 font-mono-code text-xs text-violet-200/80 break-all">
                        SHA256 {lastReceipt.digestSha256}
                      </div>
                    </div>
                  </div>
                  <Link
                    href={`/r/${lastReceipt.payload.id}`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-violet-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-violet-300 shrink-0"
                  >
                    <span>Open Verified Dossier</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            )}

            {/* 4 Live XBRL Financial KPIs */}
            <div className="mt-7 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-violet-200/15 bg-[#0F0A20]/80 p-4">
                <div className="text-xs font-medium text-violet-300/85">
                  Annual Revenue (FY {dossier.financials.latestFiscalYear ?? "Latest"})
                </div>
                <div className="mt-1.5 font-display text-2xl font-extrabold text-slate-50">
                  {formatCompactUsd(dossier.financials.revenue)}
                </div>
                <div className="mt-1 text-xs text-slate-300/85">
                  Annual Change: {formatPercent(dossier.financials.revenueGrowthRatio)}
                </div>
              </div>

              <div className="rounded-2xl border border-fuchsia-200/15 bg-[#0F0A20]/80 p-4">
                <div className="text-xs font-medium text-fuchsia-300/85">
                  Annual Net Income
                </div>
                <div className="mt-1.5 font-display text-2xl font-extrabold text-slate-50">
                  {formatCompactUsd(dossier.financials.netIncome)}
                </div>
                <div className="mt-1 text-xs text-slate-300/85">
                  Net Profit Margin: {formatPercent(dossier.financials.netMarginRatio)}
                </div>
              </div>

              <div className="rounded-2xl border border-fuchsia-200/15 bg-[#0F0A20]/80 p-4">
                <div className="text-xs font-medium text-fuchsia-300/85">
                  Total Balance Sheet Assets
                </div>
                <div className="mt-1.5 font-display text-2xl font-extrabold text-slate-50">
                  {formatCompactUsd(dossier.financials.totalAssets)}
                </div>
                <div className="mt-1 text-xs text-slate-300/85">
                  Reported via SEC XBRL Facts
                </div>
              </div>

              <div className="rounded-2xl border border-amber-200/15 bg-[#0F0A20]/80 p-4">
                <div className="text-xs font-medium text-amber-300/85">
                  Cash & Equivalents
                </div>
                <div className="mt-1.5 font-display text-2xl font-extrabold text-slate-50">
                  {formatCompactUsd(dossier.financials.cashAndEquivalents)}
                </div>
                <div className="mt-1 text-xs text-slate-300/85">
                  Liquidity Snapshot
                </div>
              </div>
            </div>
          </div>

          {/* Multi Year XBRL Visual Bar Chart + Recent SEC Filings */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Multi Year Revenue & Net Income Chart */}
            <div className="aurora-glass rounded-3xl p-6 lg:col-span-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-5">
                  <div>
                    <h3 className="font-display text-lg font-bold text-slate-50">
                      Multi Year XBRL Trajectory
                    </h3>
                    <p className="text-xs text-slate-300/85 mt-0.5">
                      Annual Revenue vs Net Income from Form 10K filings
                    </p>
                  </div>
                  <TrendingUp className="h-5 w-5 text-violet-300 shrink-0" />
                </div>

                {dossier.financials.history.length > 0 ? (
                  <div className="space-y-4">
                    {dossier.financials.history.map((point) => {
                      const revPct = Math.max(
                        6,
                        Math.round(((point.revenue ?? 0) / maxRevenue) * 100)
                      );
                      const netPct = Math.max(
                        4,
                        Math.round((Math.max(point.netIncome ?? 0, 0) / maxRevenue) * 100)
                      );
                      return (
                        <div key={point.fiscalYear} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-mono-code font-bold text-slate-200">
                              FY {point.fiscalYear}
                            </span>
                            <span className="text-slate-300">
                              Rev <strong className="text-violet-300">{formatCompactUsd(point.revenue)}</strong> · Net{" "}
                              <strong className="text-fuchsia-300">{formatCompactUsd(point.netIncome)}</strong>
                            </span>
                          </div>
                          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-900/85">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-violet-400 to-fuchsia-400 transition-all duration-500"
                              style={{ width: `${revPct}%` }}
                            />
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900/70">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-fuchsia-400 to-pink-400 transition-all duration-500"
                              style={{ width: `${netPct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-slate-300">
                    Annual XBRL series is not published for this issuer.
                  </p>
                )}
              </div>

              <div className="mt-6 flex items-center gap-4 border-t border-violet-200/10 pt-4 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-violet-400" />
                  Annual Revenue
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-fuchsia-400" />
                  Net Income
                </span>
              </div>
            </div>

            {/* Recent Official SEC Filings Table */}
            <div className="aurora-glass rounded-3xl p-6 lg:col-span-7">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-50">
                    Recent Official SEC Filings
                  </h3>
                  <p className="text-xs text-slate-300/85 mt-0.5">
                    Direct document links to U.S. SEC EDGAR archive records
                  </p>
                </div>
                <FileCheck2 className="h-5 w-5 text-fuchsia-300 shrink-0" />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-violet-200/15 text-[11px] uppercase tracking-wider text-slate-400">
                      <th className="py-2.5 pr-3 font-semibold">Filing</th>
                      <th className="py-2.5 pr-3 font-semibold">Filed Date</th>
                      <th className="py-2.5 pr-3 font-semibold hidden sm:table-cell">Period</th>
                      <th className="py-2.5 text-right font-semibold">Official Record</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-violet-200/10 text-sm">
                    {dossier.recentFilings.slice(0, 8).map((filing) => (
                      <tr
                        key={filing.accessionNumberRaw}
                        className="transition hover:bg-violet-500/8"
                      >
                        <td className="py-3 pr-3">
                          <span className="inline-flex items-center rounded-lg border border-violet-300/25 bg-violet-500/15 px-2.5 py-0.5 text-xs font-bold text-violet-200 whitespace-nowrap">
                            {filing.formDisplay}
                          </span>
                        </td>
                        <td className="py-3 pr-3 text-slate-200 whitespace-nowrap text-xs sm:text-sm">
                          {filing.filingDateDisplay}
                        </td>
                        <td className="py-3 pr-3 text-slate-400 whitespace-nowrap text-xs hidden sm:table-cell">
                          {filing.reportDateDisplay}
                        </td>
                        <td className="py-3 text-right">
                          <a
                            href={filing.documentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-fuchsia-300 hover:text-fuchsia-200 whitespace-nowrap"
                          >
                            <span>SEC EDGAR</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* MODULE 02: COMPARE TWO FILERS */}
      {activeTab === "compare" && (
        <section className="space-y-6">
          <div className="aurora-glass-strong rounded-3xl p-6 sm:p-8">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-slate-50">
                  Compare Two Public Filers Side by Side
                </h2>
                <p className="mt-1 text-sm text-slate-300">
                  Benchmark live SEC EDGAR revenue, net profit margin, balance sheet assets, and seal a joint comparison provenance receipt.
                </p>
              </div>

              <button
                type="button"
                onClick={handleSealComparison}
                disabled={sealingCompare}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-400 to-fuchsia-400 px-5 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-violet-500/20 transition hover:brightness-110 disabled:opacity-60 cursor-pointer shrink-0"
              >
                {sealingCompare ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShieldCheck className="h-4 w-4" />
                )}
                <span>
                  {sealingCompare
                    ? "Sealing Joint Receipt..."
                    : "Seal Joint Comparison Receipt"}
                </span>
              </button>
            </div>

            {/* Dual Picker Controls */}
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-violet-200/20 bg-[#0F0A20]/85 p-4">
                <label className="block text-xs font-semibold uppercase tracking-wider text-violet-300 mb-2">
                  Primary Filer
                </label>
                <div className="flex flex-wrap gap-2">
                  {featuredCompanies.map((c) => (
                    <button
                      key={`L${c.ticker}`}
                      type="button"
                      onClick={() => {
                        setLeftTicker(c.ticker);
                        handleLoadComparison(c.ticker, rightTicker);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                        leftTicker === c.ticker
                          ? "aurora-pill-active text-white"
                          : "border border-violet-200/15 bg-white/5 text-slate-200 hover:bg-white/10"
                      }`}
                    >
                      <span className="flex h-5 w-5 items-center justify-center rounded-md bg-white/95 p-0.5">
                        <img src={c.logo} alt={c.shortName} width={14} height={14} className="h-3.5 w-3.5 object-contain" />
                      </span>
                      <span>{c.ticker}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-fuchsia-200/20 bg-[#0F0A20]/85 p-4">
                <label className="block text-xs font-semibold uppercase tracking-wider text-fuchsia-300 mb-2">
                  Peer Filer
                </label>
                <div className="flex flex-wrap gap-2">
                  {featuredCompanies.map((c) => (
                    <button
                      key={`R${c.ticker}`}
                      type="button"
                      onClick={() => {
                        setRightTicker(c.ticker);
                        handleLoadComparison(leftTicker, c.ticker);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                        rightTicker === c.ticker
                          ? "aurora-pill-active text-white"
                          : "border border-fuchsia-200/15 bg-white/5 text-slate-200 hover:bg-white/10"
                      }`}
                    >
                      <span className="flex h-5 w-5 items-center justify-center rounded-md bg-white/95 p-0.5">
                        <img src={c.logo} alt={c.shortName} width={14} height={14} className="h-3.5 w-3.5 object-contain" />
                      </span>
                      <span>{c.ticker}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {compareReceipt && (
              <div className="mt-5 rounded-2xl border border-violet-400/40 bg-violet-500/12 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-sm font-bold text-violet-100">
                    Joint Comparison Receipt Sealed: {compareReceipt.payload.id}
                  </div>
                  <div className="font-mono-code text-xs text-violet-200/80 break-all mt-0.5">
                    SHA256 {compareReceipt.digestSha256}
                  </div>
                </div>
                <Link
                  href={`/r/${compareReceipt.payload.id}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-violet-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-violet-300 shrink-0"
                >
                  <span>Verify Joint Receipt</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}

            {/* Side by Side Comparison Grid */}
            <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
              {[leftDossier, rightDossier].map((item, idx) => (
                <div
                  key={`${item.cik}${idx}`}
                  className="rounded-2xl border border-violet-200/15 bg-[#100B24]/85 p-5"
                >
                  <div className="flex items-center gap-3.5 mb-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/95 p-2 shadow">
                      {item.logo ? (
                        <img src={item.logo} alt={item.displayName} width={28} height={28} className="h-7 w-7 object-contain" />
                      ) : (
                        <Building2 className="h-6 w-6 text-violet-300" />
                      )}
                    </div>
                    <div>
                      <div className="font-display text-lg font-extrabold text-slate-50">
                        {item.entityName}
                      </div>
                      <div className="font-mono-code text-xs text-violet-300">
                        {item.ticker} · CIK {item.cik}
                      </div>
                    </div>
                  </div>

                  <dl className="grid grid-cols-2 gap-3 text-sm">
                    <div className="rounded-xl bg-white/5 p-3">
                      <dt className="text-[11px] text-slate-400">Annual Revenue</dt>
                      <dd className="mt-1 font-display text-lg font-bold text-violet-300">
                        {loadingCompare ? "Loading..." : formatCompactUsd(item.financials.revenue)}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-white/5 p-3">
                      <dt className="text-[11px] text-slate-400">Net Income</dt>
                      <dd className="mt-1 font-display text-lg font-bold text-fuchsia-300">
                        {loadingCompare ? "Loading..." : formatCompactUsd(item.financials.netIncome)}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-white/5 p-3">
                      <dt className="text-[11px] text-slate-400">Net Profit Margin</dt>
                      <dd className="mt-1 font-bold text-slate-100">
                        {formatPercent(item.financials.netMarginRatio)}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-white/5 p-3">
                      <dt className="text-[11px] text-slate-400">Total Assets</dt>
                      <dd className="mt-1 font-bold text-slate-100">
                        {formatCompactUsd(item.financials.totalAssets)}
                      </dd>
                    </div>
                  </dl>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* MODULE 03: AUDIT & CITATIONS */}
      {activeTab === "citations" && (
        <section className="space-y-6">
          <div className="aurora-glass-strong rounded-3xl p-6 sm:p-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-slate-50">
                  Audit Briefs & Filing Citations for {dossier.entityName}
                </h2>
                <p className="mt-1 text-sm text-slate-300">
                  Export ready to paste board memos, legal SEC citations, structured XBRL JSON, or print a clean certificate.
                </p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-violet-300/35 bg-violet-500/20 px-4 py-2.5 text-sm font-bold text-violet-100 transition hover:bg-violet-500/30 cursor-pointer shrink-0"
              >
                <Printer className="h-4 w-4" />
                <span>Print Filing Certificate</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              {/* Board Audit Memo */}
              <div className="rounded-2xl border border-violet-200/15 bg-[#0F0A20]/85 p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="font-display text-base font-bold text-violet-200">
                      Board Audit Memo
                    </h3>
                    <button
                      type="button"
                      onClick={() => handleCopy("memo", boardAuditMemo)}
                      className="inline-flex items-center gap-1 rounded-lg border border-violet-300/30 bg-violet-500/15 px-2.5 py-1 text-xs font-semibold text-violet-100 hover:bg-violet-500/25 cursor-pointer"
                    >
                      {copiedKey === "memo" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedKey === "memo" ? "Copied" : "Copy"}</span>
                    </button>
                  </div>
                  <pre className="whitespace-pre-wrap rounded-xl bg-black/30 p-3.5 text-xs text-slate-200 leading-relaxed font-mono-code">
                    {boardAuditMemo}
                  </pre>
                </div>
              </div>

              {/* Legal Filing Citation */}
              <div className="rounded-2xl border border-fuchsia-200/15 bg-[#0F0A20]/85 p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="font-display text-base font-bold text-fuchsia-200">
                      Legal Filing Citation
                    </h3>
                    <button
                      type="button"
                      onClick={() => handleCopy("legal", legalCitation)}
                      className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-300/30 bg-fuchsia-500/15 px-2.5 py-1 text-xs font-semibold text-fuchsia-100 hover:bg-fuchsia-500/25 cursor-pointer"
                    >
                      {copiedKey === "legal" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedKey === "legal" ? "Copied" : "Copy"}</span>
                    </button>
                  </div>
                  <p className="rounded-xl bg-black/30 p-3.5 text-xs text-slate-200 leading-relaxed">
                    {legalCitation}
                  </p>
                </div>
              </div>

              {/* XBRL JSON Snapshot */}
              <div className="rounded-2xl border border-amber-200/15 bg-[#0F0A20]/85 p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="font-display text-base font-bold text-amber-200">
                      XBRL JSON Snapshot
                    </h3>
                    <button
                      type="button"
                      onClick={() => handleCopy("json", xbrlSnapshotJson)}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-300/30 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-100 hover:bg-amber-500/25 cursor-pointer"
                    >
                      {copiedKey === "json" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedKey === "json" ? "Copied" : "Copy"}</span>
                    </button>
                  </div>
                  <pre className="max-h-60 overflow-auto rounded-xl bg-black/30 p-3.5 text-xs text-slate-200 leading-relaxed font-mono-code">
                    {xbrlSnapshotJson}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Recent Sealed Provenance Ledger */}
      <section className="mt-10">
        <div className="aurora-glass rounded-3xl p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="font-display text-lg font-bold text-slate-50">
                Public Provenance Receipt Ledger
              </h3>
              <p className="text-xs text-slate-300/85 mt-0.5">
                Every sealed filing and comparison receipt is independently verifiable with tamper detection
              </p>
            </div>
            <span className="rounded-full border border-violet-300/25 bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-200">
              {ledger.length} Sealed Records
            </span>
          </div>

          {ledger.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {ledger.slice(0, 6).map((entry) => (
                <Link
                  key={entry.id}
                  href={`/r/${entry.id}`}
                  className="group rounded-2xl border border-violet-200/15 bg-[#0F0A20]/80 p-4 transition hover:border-violet-300/45 hover:bg-[#181130]/90"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-code text-xs font-bold text-violet-300">
                      {entry.id}
                    </span>
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-200">
                      {entry.mode === "live" ? "Primus zkTLS" : "Preview"}
                    </span>
                  </div>
                  <div className="mt-2 font-display text-sm font-bold text-slate-50 truncate group-hover:text-violet-200">
                    {entry.title}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-300/85 truncate">
                    {entry.subtitle}
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400">
                    <span>{entry.issuedAtDisplay}</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-violet-300">
                      Verify <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-violet-200/20 bg-[#0F0A20]/55 p-6 text-center text-sm text-slate-300">
              No receipts sealed yet in this session. Select any public filer above and press Seal Filing Provenance Receipt to create the first verifiable record.
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
