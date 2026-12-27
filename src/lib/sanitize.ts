const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export function cleanDisplayText(input: string | null | undefined, fallback = "Not listed"): string {
  if (!input) return fallback;
  const cleaned = input
    .replace(/[\u2010-\u2015\u2212\-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || fallback;
}

export function formatIsoDate(iso: string | null | undefined): string {
  if (!iso) return "Not dated";
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    const year = m[1];
    const monthIdx = Math.max(0, Math.min(11, Number(m[2]) - 1));
    const day = Number(m[3]);
    return `${MONTHS[monthIdx]} ${day}, ${year}`;
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return cleanDisplayText(iso, "Not dated");
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

export function formatIsoTimestamp(iso: string | null | undefined): string {
  if (!iso) return "Not recorded";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return cleanDisplayText(iso, "Not recorded");
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()} at ${hh}:${mm} UTC`;
}

export function formatSecForm(rawForm: string | null | undefined): string {
  if (!rawForm) return "Filing";
  const compact = rawForm.replace(/[\-_\s]+/g, "").toUpperCase();
  if (compact === "10K") return "Form 10K";
  if (compact === "10KA") return "Form 10K Amended";
  if (compact === "10Q") return "Form 10Q";
  if (compact === "10QA") return "Form 10Q Amended";
  if (compact === "8K") return "Form 8K";
  if (compact === "8KA") return "Form 8K Amended";
  if (compact === "20F") return "Form 20F";
  if (compact === "6K") return "Form 6K";
  if (compact === "DEF14A") return "Proxy DEF 14A";
  if (compact === "S1") return "Form S1";
  if (compact === "S3") return "Form S3";
  return `Form ${cleanDisplayText(rawForm, "Filing")}`;
}

export function formatCompactUsd(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return "Not reported";
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "Loss $" : "$";
  if (abs >= 1e12) return `${sign}${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${sign}${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${sign}${(abs / 1e3).toFixed(1)}K`;
  return `${sign}${abs.toFixed(0)}`;
}

export function formatPercent(ratio: number | null | undefined): string {
  if (ratio === null || ratio === undefined || !Number.isFinite(ratio)) return "Not available";
  const pct = ratio * 100;
  if (pct < 0) return `Down ${Math.abs(pct).toFixed(1)}%`;
  return `${pct.toFixed(1)}%`;
}

export function formatAccessionDisplay(raw: string | null | undefined): string {
  if (!raw) return "Not assigned";
  return raw.replace(/[^a-zA-Z0-9]/g, "");
}

export function formatFiscalYearEnd(mmdd: string | null | undefined): string {
  if (!mmdd || mmdd.length !== 4) return "December";
  const m = Number(mmdd.slice(0, 2));
  const d = Number(mmdd.slice(2, 4));
  if (m >= 1 && m <= 12) {
    return `${MONTHS[m - 1]} ${d || 31}`;
  }
  return "December";
}
