export interface FeaturedCompany {
  ticker: string;
  cik: string;
  name: string;
  shortName: string;
  logo: string;
  sector: string;
  accent: string;
}

export interface SecFilingItem {
  accessionNumberRaw: string;
  accessionDisplay: string;
  formRaw: string;
  formDisplay: string;
  filingDateIso: string;
  filingDateDisplay: string;
  reportDateIso: string;
  reportDateDisplay: string;
  description: string;
  documentUrl: string;
}

export interface YearlyFinancialPoint {
  fiscalYear: number;
  revenue: number | null;
  netIncome: number | null;
  totalAssets: number | null;
  cashAndEquivalents: number | null;
}

export interface CompanyFinancialSummary {
  latestFiscalYear: number | null;
  revenue: number | null;
  netIncome: number | null;
  totalAssets: number | null;
  cashAndEquivalents: number | null;
  netMarginRatio: number | null;
  revenueGrowthRatio: number | null;
  history: YearlyFinancialPoint[];
}

export interface CompanyDossier {
  ticker: string;
  cik: string;
  cikNumeric: string;
  entityName: string;
  displayName: string;
  exchange: string;
  sicCode: string;
  sicDescription: string;
  stateOfIncorporation: string;
  fiscalYearEnd: string;
  entityType: string;
  logo: string | null;
  accent: string;
  sourceUrl: string;
  factsUrl: string;
  fetchedAtIso: string;
  fetchedAtDisplay: string;
  latestAnnualFiling: SecFilingItem | null;
  recentFilings: SecFilingItem[];
  financials: CompanyFinancialSummary;
}

export interface PrimusAttestationRecord {
  recipient: string;
  timestamp: number;
  data: string;
  request: {
    url: string;
    method: string;
    header?: string;
    body?: string;
  };
  reponseResolve: {
    keyName: string;
    parseType: string;
    parsePath: string;
  }[];
  attestors: {
    attestorAddr: string;
    url: string;
  }[];
  signatures: string[];
  attConditions?: string;
  additionParams?: string;
}

export interface SourceProofRecord {
  mode: "live" | "preview";
  verified: boolean;
  algorithm: "proxytls";
  sourceLabel: string;
  sourceUrl: string;
  attestorAddress: string | null;
  attestationTimestamp: number | null;
  responseDigestSha256: string;
  attestation: PrimusAttestationRecord | null;
  attestor?: string | null;
  signature?: string | null;
  timestamp?: number | null;
  attData?: string | null;
  note: string;
}

export interface SingleReceiptSubject {
  ticker: string;
  cik: string;
  entityName: string;
  exchange: string;
  sicDescription: string;
  latestForm: string;
  latestFilingDate: string;
  latestAccessionDisplay: string;
  latestDocumentUrl: string;
  fiscalYear: number | null;
  revenueUsd: number | null;
  netIncomeUsd: number | null;
  totalAssetsUsd: number | null;
  cashUsd: number | null;
  netMarginRatio: number | null;
  recentFilingCount: number;
}

export interface ComparisonReceiptSubject {
  left: SingleReceiptSubject;
  right: SingleReceiptSubject;
  revenueLeaderTicker: string;
  revenueDeltaUsd: number | null;
  marginLeaderTicker: string;
  marginDeltaRatio: number | null;
}

export interface DocketlatchReceiptPayload {
  id: string;
  kind: "filing" | "comparison";
  issuedAt: string;
  issuedAtDisplay: string;
  issuer: string;
  actorLabel: string;
  sourceProof: SourceProofRecord;
  subject: SingleReceiptSubject | ComparisonReceiptSubject;
  snapshotHashSha256: string;
}

export interface SignedDocketlatchReceipt {
  payload: DocketlatchReceiptPayload;
  digestSha256: string;
  signatureHmac: string;
}

export interface LedgerEntry {
  id: string;
  kind: "filing" | "comparison";
  title: string;
  subtitle: string;
  issuedAt: string;
  issuedAtDisplay: string;
  mode: "live" | "preview";
  digestShort: string;
}
