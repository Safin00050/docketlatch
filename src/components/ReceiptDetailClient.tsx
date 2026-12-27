"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { formatCompactUsd, formatPercent } from "@/lib/sanitize";
import type {
  ComparisonReceiptSubject,
  SignedDocketlatchReceipt,
  SingleReceiptSubject,
} from "@/lib/types";

interface ReceiptDetailClientProps {
  receipt: SignedDocketlatchReceipt;
  initialVerification: {
    valid: boolean;
    checks: {
      structureValid: boolean;
      digestMatches: boolean;
      signatureValid: boolean;
      primusVerified: boolean;
    };
    computedDigest: string | null;
    reason: string;
  };
}

export function ReceiptDetailClient({
  receipt,
  initialVerification,
}: ReceiptDetailClientProps) {
  const [tamperResult, setTamperResult] = useState<{
    originalValid: boolean;
    tamperedValid: boolean;
    tamperedReason: string;
  } | null>(null);
  const [testingTamper, setTestingTamper] = useState(false);

  const [liveCheckResult, setLiveCheckResult] = useState<{
    checkedAt: string;
    changed: boolean;
    summary: string;
  } | null>(null);
  const [checkingLive, setCheckingLive] = useState(false);

  const handleTestTamper = async () => {
    setTestingTamper(true);
    try {
      const origRes = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ receipt }),
      });
      const origData = (await origRes.json()) as { valid: boolean };

      const cloned = JSON.parse(JSON.stringify(receipt)) as SignedDocketlatchReceipt;
      cloned.payload.actorLabel = "Tampered External Record";

      const tampRes = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ receipt: cloned }),
      });
      const tampData = (await tampRes.json()) as { valid: boolean; reason: string };

      setTamperResult({
        originalValid: origData.valid,
        tamperedValid: tampData.valid,
        tamperedReason: tampData.reason,
      });
    } finally {
      setTestingTamper(false);
    }
  };

  const handleCheckLiveSec = async () => {
    setCheckingLive(true);
    try {
      const res = await fetch(`/api/receipts/${encodeURIComponent(receipt.payload.id)}?checkLive=1`, {
        cache: "no-store",
      });
      const data = (await res.json()) as {
        liveCheck?: { checkedAt: string; changed: boolean; summary: string };
      };
      if (data.liveCheck) {
        setLiveCheckResult(data.liveCheck);
      }
    } finally {
      setCheckingLive(false);
    }
  };

  const isSingle = receipt.payload.kind === "filing";
  const single = isSingle ? (receipt.payload.subject as SingleReceiptSubject) : null;
  const comp = !isSingle ? (receipt.payload.subject as ComparisonReceiptSubject) : null;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-8 pb-16 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full border border-violet-200/20 bg-[#100B24]/80 px-4 py-2 text-xs font-semibold text-violet-200 transition hover:border-violet-300/45"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Filing Workbench</span>
        </Link>

        <span className="font-mono-code rounded-full border border-violet-300/30 bg-violet-500/15 px-3.5 py-1.5 text-xs font-bold text-violet-200">
          Receipt ID {receipt.payload.id}
        </span>
      </div>

      <div className="aurora-glass-strong rounded-3xl p-6 sm:p-8 space-y-6">
        {/* Header Status */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-300/35 bg-violet-500/15 px-3 py-1 text-xs font-bold text-violet-200 mb-3">
              {initialVerification.valid ? (
                <ShieldCheck className="h-4 w-4 text-violet-300" />
              ) : (
                <ShieldAlert className="h-4 w-4 text-rose-300" />
              )}
              <span>
                {initialVerification.valid
                  ? "Cryptographic Integrity Verified"
                  : "Integrity Check Failed"}
              </span>
            </div>

            <h1 className="font-display text-2xl font-extrabold text-slate-50 sm:text-3xl">
              {single
                ? `${single.entityName} (${single.ticker}) Filing Provenance Dossier`
                : `${comp?.left.ticker} vs ${comp?.right.ticker} Joint Comparison Dossier`}
            </h1>
            <p className="mt-1.5 text-sm text-slate-300">
              Sealed on {receipt.payload.issuedAtDisplay} · Attributed to {receipt.payload.actorLabel}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleTestTamper}
              disabled={testingTamper}
              className="inline-flex items-center gap-2 rounded-xl border border-amber-300/40 bg-amber-500/15 px-4 py-2.5 text-xs font-bold text-amber-100 transition hover:bg-amber-500/25 cursor-pointer"
            >
              {testingTamper ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5 text-amber-300" />
              )}
              <span>Test Tamper Detection</span>
            </button>

            <button
              type="button"
              onClick={handleCheckLiveSec}
              disabled={checkingLive}
              className="inline-flex items-center gap-2 rounded-xl border border-fuchsia-300/40 bg-fuchsia-500/15 px-4 py-2.5 text-xs font-bold text-fuchsia-100 transition hover:bg-fuchsia-500/25 cursor-pointer"
            >
              {checkingLive ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5 text-fuchsia-300" />
              )}
              <span>Check Live SEC Changes</span>
            </button>
          </div>
        </div>

        {/* 4 Cryptographic Check Pills */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Structure Valid", ok: initialVerification.checks.structureValid },
            { label: "SHA256 Digest Match", ok: initialVerification.checks.digestMatches },
            { label: "HMAC Signature Valid", ok: initialVerification.checks.signatureValid },
            {
              label:
                receipt.payload.sourceProof.mode === "live"
                  ? "Primus zkTLS Verified"
                  : "Primus zkTLS Preview Mode",
              ok: initialVerification.checks.primusVerified,
              isPreview: receipt.payload.sourceProof.mode !== "live",
            },
          ].map((chk) => (
            <div
              key={chk.label}
              className="flex items-center gap-2.5 rounded-2xl border border-violet-200/15 bg-[#0F0A20]/85 px-4 py-3"
            >
              {chk.ok ? (
                <CheckCircle2 className="h-4 w-4 text-violet-400 shrink-0" />
              ) : chk.isPreview ? (
                <ShieldCheck className="h-4 w-4 text-amber-300 shrink-0" />
              ) : (
                <XCircle className="h-4 w-4 text-rose-400 shrink-0" />
              )}
              <span className="text-xs font-bold text-slate-100">{chk.label}</span>
            </div>
          ))}
        </div>

        {/* Interactive Tamper Test Result */}
        {tamperResult && (
          <div className="rounded-2xl border border-amber-300/35 bg-amber-500/10 p-4 text-xs space-y-1.5">
            <div className="font-bold text-amber-200">
              Live Tamper Detection Audit Completed
            </div>
            <div className="text-slate-100">
              Original Sealed Receipt Verification:{" "}
              <strong className="text-violet-300">
                {tamperResult.originalValid ? "VALID (Passed)" : "FAILED"}
              </strong>
            </div>
            <div className="text-slate-100">
              Mutated Payload Verification:{" "}
              <strong className="text-rose-300">
                {tamperResult.tamperedValid ? "VALID" : "REJECTED (Tamper Caught)"}
              </strong>
            </div>
            <div className="text-slate-300">{tamperResult.tamperedReason}</div>
          </div>
        )}

        {/* Live SEC Drift Check Result */}
        {liveCheckResult && (
          <div className="rounded-2xl border border-fuchsia-300/35 bg-fuchsia-500/12 p-4 text-xs space-y-1">
            <div className="font-bold text-fuchsia-200">
              Live SEC EDGAR Drift Check ({liveCheckResult.checkedAt})
            </div>
            <div className="text-slate-100">{liveCheckResult.summary}</div>
          </div>
        )}

        {/* Subject Details */}
        {single && (
          <div className="rounded-2xl border border-violet-200/15 bg-[#0F0A20]/80 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="font-display text-lg font-bold text-slate-50">
                Sealed Corporate Filing Snapshot
              </h2>
              <a
                href={single.latestDocumentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-fuchsia-300 hover:text-fuchsia-200"
              >
                <span>Open SEC EDGAR Source</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 text-sm">
              <div>
                <dt className="text-xs text-slate-400">Issuer & CIK</dt>
                <dd className="mt-0.5 font-semibold text-slate-100">
                  {single.ticker} · CIK {single.cik}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Latest Annual Filing</dt>
                <dd className="mt-0.5 font-semibold text-violet-300">
                  {single.latestForm} ({single.latestFilingDate})
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Accession Number</dt>
                <dd className="mt-0.5 font-mono-code text-xs text-slate-200">
                  {single.latestAccessionDisplay}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Annual Revenue</dt>
                <dd className="mt-0.5 font-bold text-slate-100">
                  {formatCompactUsd(single.revenueUsd)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Net Income</dt>
                <dd className="mt-0.5 font-bold text-slate-100">
                  {formatCompactUsd(single.netIncomeUsd)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Net Profit Margin</dt>
                <dd className="mt-0.5 font-bold text-fuchsia-300">
                  {formatPercent(single.netMarginRatio)}
                </dd>
              </div>
            </dl>
          </div>
        )}

        {comp && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[comp.left, comp.right].map((item) => (
              <div
                key={item.cik}
                className="rounded-2xl border border-violet-200/15 bg-[#0F0A20]/80 p-5"
              >
                <div className="font-display text-base font-bold text-slate-50">
                  {item.entityName} ({item.ticker})
                </div>
                <div className="font-mono-code text-xs text-violet-300 mt-0.5">
                  CIK {item.cik} · {item.latestForm}
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="text-slate-400">Revenue</dt>
                    <dd className="mt-0.5 font-bold text-slate-100">
                      {formatCompactUsd(item.revenueUsd)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Net Margin</dt>
                    <dd className="mt-0.5 font-bold text-fuchsia-300">
                      {formatPercent(item.netMarginRatio)}
                    </dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>
        )}

        {/* Cryptographic Proof Metadata */}
        <div className="rounded-2xl border border-violet-200/15 bg-[#080514]/90 p-5 space-y-2.5 text-xs">
          <div className="font-display text-sm font-bold text-slate-100">
            Cryptographic Envelope & Primus Source Proof
          </div>
          <div className="font-mono-code text-slate-300 break-all">
            <span className="text-slate-400">Receipt SHA256 Digest: </span>
            {receipt.digestSha256}
          </div>
          <div className="font-mono-code text-slate-300 break-all">
            <span className="text-slate-400">HMAC Seal Signature: </span>
            {receipt.signatureHmac}
          </div>
          <div className="text-slate-300 pt-1">{receipt.payload.sourceProof.note}</div>
        </div>
      </div>
    </main>
  );
}
