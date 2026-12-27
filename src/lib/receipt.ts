import {
  canonicalStringify,
  hmacHex,
  makeReceiptId,
  safeEqualHex,
  sha256Hex,
} from "./hmac";
import { attestSecSource } from "./primus";
import { cleanDisplayText, formatIsoTimestamp } from "./sanitize";
import { tokenSecret } from "./secrets";
import type {
  CompanyDossier,
  ComparisonReceiptSubject,
  DocketlatchReceiptPayload,
  SignedDocketlatchReceipt,
  SingleReceiptSubject,
} from "./types";

export function buildSingleSubject(dossier: CompanyDossier): SingleReceiptSubject {
  const latest = dossier.latestAnnualFiling ?? dossier.recentFilings[0] ?? null;
  return {
    ticker: dossier.ticker,
    cik: dossier.cik,
    entityName: dossier.entityName,
    exchange: dossier.exchange,
    sicDescription: dossier.sicDescription,
    latestForm: latest?.formDisplay ?? "Form 10K",
    latestFilingDate: latest?.filingDateDisplay ?? "Recent",
    latestAccessionDisplay: latest?.accessionDisplay ?? "Not assigned",
    latestDocumentUrl: latest?.documentUrl ?? dossier.sourceUrl,
    fiscalYear: dossier.financials.latestFiscalYear,
    revenueUsd: dossier.financials.revenue,
    netIncomeUsd: dossier.financials.netIncome,
    totalAssetsUsd: dossier.financials.totalAssets,
    cashUsd: dossier.financials.cashAndEquivalents,
    netMarginRatio: dossier.financials.netMarginRatio,
    recentFilingCount: dossier.recentFilings.length,
  };
}

function signPayload(payload: DocketlatchReceiptPayload): SignedDocketlatchReceipt {
  const canonical = canonicalStringify(payload);
  const digestSha256 = sha256Hex(canonical);
  const signatureHmac = hmacHex(digestSha256, tokenSecret());
  return {
    payload,
    digestSha256,
    signatureHmac,
  };
}

export async function sealFilingReceipt(
  dossier: CompanyDossier,
  actorLabel?: string
): Promise<SignedDocketlatchReceipt> {
  const subject = buildSingleSubject(dossier);
  const snapshotCanonical = canonicalStringify(subject);
  const snapshotHashSha256 = sha256Hex(snapshotCanonical);
  const sourceProof = await attestSecSource(dossier.cik, snapshotCanonical);
  const issuedAt = new Date().toISOString();

  const payload: DocketlatchReceiptPayload = {
    id: makeReceiptId("DLF"),
    kind: "filing",
    issuedAt,
    issuedAtDisplay: formatIsoTimestamp(issuedAt),
    issuer: "Docketlatch Corporate Filing Provenance Engine",
    actorLabel: cleanDisplayText(actorLabel, "Public Analyst Session"),
    sourceProof,
    subject,
    snapshotHashSha256,
  };
  return signPayload(payload);
}

export async function sealComparisonReceipt(
  leftDossier: CompanyDossier,
  rightDossier: CompanyDossier,
  actorLabel?: string
): Promise<SignedDocketlatchReceipt> {
  const left = buildSingleSubject(leftDossier);
  const right = buildSingleSubject(rightDossier);

  const leftRev = left.revenueUsd ?? 0;
  const rightRev = right.revenueUsd ?? 0;
  const revenueLeaderTicker = leftRev >= rightRev ? left.ticker : right.ticker;
  const revenueDeltaUsd =
    left.revenueUsd !== null && right.revenueUsd !== null
      ? Math.abs(left.revenueUsd - right.revenueUsd)
      : null;

  const leftM = left.netMarginRatio ?? -999;
  const rightM = right.netMarginRatio ?? -999;
  const marginLeaderTicker = leftM >= rightM ? left.ticker : right.ticker;
  const marginDeltaRatio =
    left.netMarginRatio !== null && right.netMarginRatio !== null
      ? Math.abs(left.netMarginRatio - right.netMarginRatio)
      : null;

  const subject: ComparisonReceiptSubject = {
    left,
    right,
    revenueLeaderTicker,
    revenueDeltaUsd,
    marginLeaderTicker,
    marginDeltaRatio,
  };

  const snapshotCanonical = canonicalStringify(subject);
  const snapshotHashSha256 = sha256Hex(snapshotCanonical);
  const sourceProof = await attestSecSource(leftDossier.cik, snapshotCanonical);
  const issuedAt = new Date().toISOString();

  const payload: DocketlatchReceiptPayload = {
    id: makeReceiptId("DLC"),
    kind: "comparison",
    issuedAt,
    issuedAtDisplay: formatIsoTimestamp(issuedAt),
    issuer: "Docketlatch Corporate Filing Provenance Engine",
    actorLabel: cleanDisplayText(actorLabel, "Public Analyst Session"),
    sourceProof,
    subject,
    snapshotHashSha256,
  };
  return signPayload(payload);
}

export function verifySignedReceipt(receipt: unknown): {
  valid: boolean;
  checks: {
    structureValid: boolean;
    digestMatches: boolean;
    signatureValid: boolean;
    primusVerified: boolean;
  };
  computedDigest: string | null;
  reason: string;
} {
  if (!receipt || typeof receipt !== "object") {
    return {
      valid: false,
      checks: {
        structureValid: false,
        digestMatches: false,
        signatureValid: false,
        primusVerified: false,
      },
      computedDigest: null,
      reason: "Receipt object is missing or malformed.",
    };
  }

  const r = receipt as Partial<SignedDocketlatchReceipt>;
  const structureValid = Boolean(
    r.payload &&
      typeof r.payload === "object" &&
      typeof r.payload.id === "string" &&
      typeof r.payload.issuedAt === "string" &&
      typeof r.digestSha256 === "string" &&
      typeof r.signatureHmac === "string" &&
      r.payload.subject &&
      r.payload.sourceProof
  );

  if (!structureValid || !r.payload || !r.digestSha256 || !r.signatureHmac) {
    return {
      valid: false,
      checks: {
        structureValid: false,
        digestMatches: false,
        signatureValid: false,
        primusVerified: false,
      },
      computedDigest: null,
      reason: "Required cryptographic fields are missing from this receipt.",
    };
  }

  const canonical = canonicalStringify(r.payload);
  const computedDigest = sha256Hex(canonical);
  const digestMatches = safeEqualHex(computedDigest, r.digestSha256);
  const expectedSig = hmacHex(computedDigest, tokenSecret());
  const signatureValid = safeEqualHex(expectedSig, r.signatureHmac);
  const primusVerified =
    (r.payload.sourceProof.mode === "live") && Boolean(r.payload.sourceProof.verified);

  const valid = structureValid && digestMatches && signatureValid;
  let reason = "All cryptographic integrity checks passed.";
  if (!digestMatches) {
    reason = "Tamper detected: payload content no longer matches the sealed SHA256 digest.";
  } else if (!signatureValid) {
    reason = "Tamper detected: HMAC signature verification failed for this receipt.";
  }

  return {
    valid,
    checks: {
      structureValid,
      digestMatches,
      signatureValid,
      primusVerified,
    },
    computedDigest,
    reason,
  };
}
