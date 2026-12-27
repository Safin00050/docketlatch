import {
  cleanDisplayText,
  formatAccessionDisplay,
  formatFiscalYearEnd,
  formatIsoDate,
  formatIsoTimestamp,
  formatSecForm,
} from "./sanitize";
import type {
  CompanyDossier,
  CompanyFinancialSummary,
  FeaturedCompany,
  SecFilingItem,
  YearlyFinancialPoint,
} from "./types";

export const SEC_USER_AGENT = "DocketlatchResearch/1.0 (provenance@docketlatch.app)";

export const FEATURED_COMPANIES: FeaturedCompany[] = [
  {
    ticker: "AAPL",
    cik: "0000320193",
    name: "Apple Inc.",
    shortName: "Apple",
    logo: "/companies/apple.svg",
    sector: "Consumer Hardware & Ecosystem",
    accent: "#10B981",
  },
  {
    ticker: "MSFT",
    cik: "0000789019",
    name: "Microsoft Corporation",
    shortName: "Microsoft",
    logo: "/companies/microsoft.svg",
    sector: "Enterprise Cloud & Software",
    accent: "#0EA5E9",
  },
  {
    ticker: "NVDA",
    cik: "0001045810",
    name: "NVIDIA Corporation",
    shortName: "NVIDIA",
    logo: "/companies/nvidia.svg",
    sector: "Accelerated Computing & AI",
    accent: "#76B900",
  },
  {
    ticker: "GOOGL",
    cik: "0001652044",
    name: "Alphabet Inc.",
    shortName: "Google",
    logo: "/companies/google.svg",
    sector: "Search, Cloud & Digital Platforms",
    accent: "#38BDF8",
  },
  {
    ticker: "AMZN",
    cik: "0001018724",
    name: "Amazon.com Inc.",
    shortName: "Amazon",
    logo: "/companies/amazon.svg",
    sector: "Commerce & Cloud Infrastructure",
    accent: "#F59E0B",
  },
  {
    ticker: "TSLA",
    cik: "0001318605",
    name: "Tesla Inc.",
    shortName: "Tesla",
    logo: "/companies/tesla.svg",
    sector: "Electric Vehicles & Energy",
    accent: "#F43F5E",
  },
  {
    ticker: "META",
    cik: "0001326801",
    name: "Meta Platforms Inc.",
    shortName: "Meta",
    logo: "/companies/meta.svg",
    sector: "Social Platforms & Spatial Tech",
    accent: "#3B82F6",
  },
  {
    ticker: "NFLX",
    cik: "0001065280",
    name: "Netflix Inc.",
    shortName: "Netflix",
    logo: "/companies/netflix.svg",
    sector: "Global Streaming Entertainment",
    accent: "#EF4444",
  },
];

type TickerDirectoryRow = {
  cik: string;
  ticker: string;
  title: string;
};

let directoryCache: { loadedAt: number; rows: TickerDirectoryRow[] } | null = null;
const dossierCache = new Map<string, { loadedAt: number; data: CompanyDossier }>();

export async function loadTickerDirectory(): Promise<TickerDirectoryRow[]> {
  const now = Date.now();
  if (directoryCache && now - directoryCache.loadedAt < 6 * 60 * 60 * 1000) {
    return directoryCache.rows;
  }
  const res = await fetch("https://www.sec.gov/files/company_tickers.json", {
    headers: { "User-Agent": SEC_USER_AGENT, Accept: "application/json" },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`SEC ticker directory returned HTTP ${res.status}`);
  }
  const raw = (await res.json()) as Record<string, { cik_str: number; ticker: string; title: string }>;
  const rows: TickerDirectoryRow[] = Object.values(raw).map((entry) => ({
    cik: String(entry.cik_str).padStart(10, "0"),
    ticker: String(entry.ticker || "").toUpperCase(),
    title: cleanDisplayText(entry.title, "Public Issuer"),
  }));
  directoryCache = { loadedAt: now, rows };
  return rows;
}

export async function searchPublicCompanies(query: string, limit = 8): Promise<TickerDirectoryRow[]> {
  const q = query.trim().toUpperCase();
  if (!q) {
    return FEATURED_COMPANIES.map((c) => ({ cik: c.cik, ticker: c.ticker, title: c.name }));
  }
  const rows = await loadTickerDirectory();
  const digits = q.replace(/[^0-9]/g, "");
  const exact: TickerDirectoryRow[] = [];
  const starts: TickerDirectoryRow[] = [];
  const contains: TickerDirectoryRow[] = [];

  for (const row of rows) {
    if (row.ticker === q || (digits.length >= 4 && row.cik.endsWith(digits.padStart(10, "0").slice(-digits.length)))) {
      exact.push(row);
    } else if (row.ticker.startsWith(q) || row.title.toUpperCase().startsWith(q)) {
      starts.push(row);
    } else if (row.title.toUpperCase().includes(q)) {
      contains.push(row);
    }
    if (exact.length + starts.length >= limit * 2) break;
  }
  return [...exact, ...starts, ...contains].slice(0, limit);
}

export async function resolveTickerOrCik(input: string): Promise<{ cik: string; tickerHint: string | null }> {
  const trimmed = input.trim().toUpperCase();
  const featured = FEATURED_COMPANIES.find(
    (c) => c.ticker === trimmed || c.cik === trimmed.padStart(10, "0")
  );
  if (featured) {
    return { cik: featured.cik, tickerHint: featured.ticker };
  }
  if (/^\d{1,10}$/.test(trimmed)) {
    return { cik: trimmed.padStart(10, "0"), tickerHint: null };
  }
  if (/^CIK\d{1,10}$/.test(trimmed)) {
    return { cik: trimmed.slice(3).padStart(10, "0"), tickerHint: null };
  }
  const rows = await loadTickerDirectory();
  const exactTicker = rows.find((r) => r.ticker === trimmed);
  if (exactTicker) {
    return { cik: exactTicker.cik, tickerHint: exactTicker.ticker };
  }
  const byTitle = rows.find((r) => r.title.toUpperCase().includes(trimmed));
  if (byTitle) {
    return { cik: byTitle.cik, tickerHint: byTitle.ticker };
  }
  throw new Error(`No SEC public filer found for "${cleanDisplayText(input)}"`);
}

type XbrlFactEntry = {
  val?: number;
  end?: string;
  start?: string;
  fy?: number;
  fp?: string;
  form?: string;
  filed?: string;
  frame?: string;
};

function extractAnnualSeries(
  usGaap: Record<string, { units?: { USD?: XbrlFactEntry[] } }> | undefined,
  tagCandidates: string[],
  isFlowMetric: boolean
): Map<number, number> {
  const byYear = new Map<number, { val: number; filed: string }>();
  if (!usGaap) return new Map();

  for (const tag of tagCandidates) {
    const entries = usGaap[tag]?.units?.USD;
    if (!Array.isArray(entries)) continue;

    for (const item of entries) {
      if (typeof item.val !== "number" || !Number.isFinite(item.val)) continue;
      if (!item.form || !["10-K", "10-K/A", "20-F"].includes(item.form)) continue;
      if (!item.end) continue;

      if (isFlowMetric && item.start) {
        const startMs = Date.parse(item.start);
        const endMs = Date.parse(item.end);
        const days = (endMs - startMs) / (1000 * 60 * 60 * 24);
        if (!Number.isFinite(days) || days < 300 || days > 400) continue;
      }

      const endYear = Number(item.end.slice(0, 4));
      if (!Number.isFinite(endYear) || endYear < 2018 || endYear > 2030) continue;

      const filed = item.filed ?? "";
      const prev = byYear.get(endYear);
      if (!prev || filed > prev.filed) {
        byYear.set(endYear, { val: item.val, filed });
      }
    }
    if (byYear.size >= 3) break;
  }

  const result = new Map<number, number>();
  for (const [year, rec] of byYear.entries()) {
    result.set(year, rec.val);
  }
  return result;
}

function buildFinancialSummary(factsJson: Record<string, unknown> | null): CompanyFinancialSummary {
  const facts = (factsJson?.facts ?? {}) as Record<string, unknown>;
  const usGaap = (facts["us-gaap"] ?? {}) as Record<string, { units?: { USD?: XbrlFactEntry[] } }>;

  const revMap = extractAnnualSeries(
    usGaap,
    [
      "RevenueFromContractWithCustomerExcludingAssessedTax",
      "Revenues",
      "SalesRevenueNet",
      "RevenueFromContractWithCustomerIncludingAssessedTax",
    ],
    true
  );
  const netMap = extractAnnualSeries(usGaap, ["NetIncomeLoss", "ProfitLoss"], true);
  const assetsMap = extractAnnualSeries(usGaap, ["Assets"], false);
  const cashMap = extractAnnualSeries(
    usGaap,
    [
      "CashAndCashEquivalentsAtCarryingValue",
      "CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents",
      "Cash",
    ],
    false
  );

  const yearSet = new Set<number>([
    ...revMap.keys(),
    ...netMap.keys(),
    ...assetsMap.keys(),
    ...cashMap.keys(),
  ]);
  const sortedYears = Array.from(yearSet).sort((a, b) => a - b).slice(-5);

  const history: YearlyFinancialPoint[] = sortedYears.map((fy) => ({
    fiscalYear: fy,
    revenue: revMap.get(fy) ?? null,
    netIncome: netMap.get(fy) ?? null,
    totalAssets: assetsMap.get(fy) ?? null,
    cashAndEquivalents: cashMap.get(fy) ?? null,
  }));

  const latest = history[history.length - 1] ?? null;
  const prev = history.length >= 2 ? history[history.length - 2] : null;

  const revenue = latest?.revenue ?? null;
  const netIncome = latest?.netIncome ?? null;
  const netMarginRatio =
    revenue && revenue > 0 && netIncome !== null ? netIncome / revenue : null;
  const revenueGrowthRatio =
    revenue !== null && prev?.revenue && prev.revenue > 0
      ? (revenue - prev.revenue) / prev.revenue
      : null;

  return {
    latestFiscalYear: latest?.fiscalYear ?? null,
    revenue,
    netIncome,
    totalAssets: latest?.totalAssets ?? null,
    cashAndEquivalents: latest?.cashAndEquivalents ?? null,
    netMarginRatio,
    revenueGrowthRatio,
    history,
  };
}

export async function fetchCompanyDossier(tickerOrCik: string, bypassCache = false): Promise<CompanyDossier> {
  const { cik, tickerHint } = await resolveTickerOrCik(tickerOrCik);
  const cached = dossierCache.get(cik);
  if (!bypassCache && cached && Date.now() - cached.loadedAt < 5 * 60 * 1000) {
    return cached.data;
  }

  const sourceUrl = `https://data.sec.gov/submissions/CIK${cik}.json`;
  const factsUrl = `https://data.sec.gov/api/xbrl/companyfacts/CIK${cik}.json`;

  const [subRes, factsRes] = await Promise.all([
    fetch(sourceUrl, {
      headers: { "User-Agent": SEC_USER_AGENT, Accept: "application/json" },
      cache: "no-store",
    }),
    fetch(factsUrl, {
      headers: { "User-Agent": SEC_USER_AGENT, Accept: "application/json" },
      cache: "no-store",
    }),
  ]);

  if (!subRes.ok) {
    throw new Error(`SEC EDGAR submissions returned HTTP ${subRes.status} for CIK ${cik}`);
  }

  const subJson = (await subRes.json()) as {
    cik?: string;
    name?: string;
    tickers?: string[];
    exchanges?: string[];
    sic?: string;
    sicDescription?: string;
    stateOfIncorporation?: string;
    fiscalYearEnd?: string;
    entityType?: string;
    filings?: {
      recent?: {
        accessionNumber?: string[];
        filingDate?: string[];
        reportDate?: string[];
        form?: string[];
        primaryDocument?: string[];
        primaryDocDescription?: string[];
      };
    };
  };

  let factsJson: Record<string, unknown> | null = null;
  if (factsRes.ok) {
    try {
      factsJson = (await factsRes.json()) as Record<string, unknown>;
    } catch {
      factsJson = null;
    }
  }

  const featured = FEATURED_COMPANIES.find((c) => c.cik === cik);
  const ticker = featured?.ticker || tickerHint || subJson.tickers?.[0] || `CIK${Number(cik)}`;
  const cikNumeric = String(Number(cik));

  const recent = subJson.filings?.recent ?? {};
  const forms = recent.form ?? [];
  const accs = recent.accessionNumber ?? [];
  const fDates = recent.filingDate ?? [];
  const rDates = recent.reportDate ?? [];
  const docs = recent.primaryDocument ?? [];
  const descs = recent.primaryDocDescription ?? [];

  const keyForms = new Set(["10-K", "10-K/A", "10-Q", "10-Q/A", "8-K", "8-K/A", "DEF 14A", "20-F", "6-K"]);
  const filtered: SecFilingItem[] = [];
  const fallback: SecFilingItem[] = [];

  for (let i = 0; i < forms.length && filtered.length < 12; i++) {
    const formRaw = forms[i] ?? "";
    const accRaw = accs[i] ?? "";
    const doc = docs[i] ?? "";
    const accNoDash = accRaw.replace(/-/g, "");
    const item: SecFilingItem = {
      accessionNumberRaw: accRaw,
      accessionDisplay: formatAccessionDisplay(accRaw),
      formRaw,
      formDisplay: formatSecForm(formRaw),
      filingDateIso: fDates[i] ?? "",
      filingDateDisplay: formatIsoDate(fDates[i]),
      reportDateIso: rDates[i] ?? "",
      reportDateDisplay: formatIsoDate(rDates[i] || fDates[i]),
      description: cleanDisplayText(descs[i], `${formatSecForm(formRaw)} Corporate Disclosure`),
      documentUrl: doc
        ? `https://www.sec.gov/Archives/edgar/data/${cikNumeric}/${accNoDash}/${doc}`
        : `https://www.sec.gov/edgar/browse/?CIK=${cik}`,
    };
    if (keyForms.has(formRaw)) {
      filtered.push(item);
    } else if (fallback.length < 8) {
      fallback.push(item);
    }
  }

  const recentFilings = filtered.length > 0 ? filtered : fallback;
  const latestAnnualFiling =
    recentFilings.find((f) => f.formRaw === "10-K" || f.formRaw === "20-F") ??
    recentFilings[0] ??
    null;

  const fetchedAtIso = new Date().toISOString();
  const dossier: CompanyDossier = {
    ticker,
    cik,
    cikNumeric,
    entityName: cleanDisplayText(subJson.name, featured?.name ?? ticker),
    displayName: featured?.shortName ?? cleanDisplayText(subJson.name, ticker),
    exchange: cleanDisplayText(subJson.exchanges?.[0], "US Public Market"),
    sicCode: cleanDisplayText(subJson.sic, "Not listed"),
    sicDescription: cleanDisplayText(subJson.sicDescription, featured?.sector ?? "Public Corporation"),
    stateOfIncorporation: cleanDisplayText(subJson.stateOfIncorporation, "United States"),
    fiscalYearEnd: formatFiscalYearEnd(subJson.fiscalYearEnd),
    entityType: cleanDisplayText(subJson.entityType, "Operating Company"),
    logo: featured?.logo ?? null,
    accent: featured?.accent ?? "#10B981",
    sourceUrl,
    factsUrl,
    fetchedAtIso,
    fetchedAtDisplay: formatIsoTimestamp(fetchedAtIso),
    latestAnnualFiling,
    recentFilings,
    financials: buildFinancialSummary(factsJson),
  };

  dossierCache.set(cik, { loadedAt: Date.now(), data: dossier });
  return dossier;
}
