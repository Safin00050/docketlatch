import fs from "fs";
import os from "os";
import path from "path";
import { list, put } from "@vercel/blob";
import type {
  ComparisonReceiptSubject,
  LedgerEntry,
  SignedDocketlatchReceipt,
  SingleReceiptSubject,
} from "./types";

const LOCAL_FILE = path.join(os.tmpdir(), "docketlatch-receipts.json");
const BLOB_PREFIX = "docketlatch/receipts/";

type StoreMap = Record<string, SignedDocketlatchReceipt>;
const memoryStore: StoreMap = {};

function readLocalMap(): StoreMap {
  try {
    const raw = fs.readFileSync(LOCAL_FILE, "utf8");
    const parsed = JSON.parse(raw) as StoreMap;
    return { ...parsed, ...memoryStore };
  } catch {
    return { ...memoryStore };
  }
}

function writeLocalMap(map: StoreMap): void {
  Object.assign(memoryStore, map);
  try {
    fs.writeFileSync(LOCAL_FILE, JSON.stringify(map), "utf8");
  } catch {
    // ignore read-only fs in serverless
  }
}

function hasBlobToken(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

export function toLedgerEntry(receipt: SignedDocketlatchReceipt): LedgerEntry {
  const { payload, digestSha256 } = receipt;
  let title = payload.id;
  let subtitle = "SEC Filing Provenance";

  if (payload.kind === "filing") {
    const s = payload.subject as SingleReceiptSubject;
    title = `${s.ticker} ${s.entityName}`;
    subtitle = `${s.latestForm} filed ${s.latestFilingDate}`;
  } else {
    const c = payload.subject as ComparisonReceiptSubject;
    title = `${c.left.ticker} vs ${c.right.ticker} Comparison`;
    subtitle = `${c.left.entityName} & ${c.right.entityName}`;
  }

  return {
    id: payload.id,
    kind: payload.kind,
    title,
    subtitle,
    issuedAt: payload.issuedAt,
    issuedAtDisplay: payload.issuedAtDisplay,
    mode: payload.sourceProof.mode,
    digestShort: digestSha256.slice(0, 14).toUpperCase(),
  };
}

export async function saveReceipt(receipt: SignedDocketlatchReceipt): Promise<void> {
  const map = readLocalMap();
  map[receipt.payload.id] = receipt;
  writeLocalMap(map);

  if (hasBlobToken()) {
    try {
      await put(
        `${BLOB_PREFIX}${receipt.payload.id}.json`,
        JSON.stringify(receipt),
        {
          access: "public",
          contentType: "application/json",
          addRandomSuffix: false,
          allowOverwrite: true,
        }
      );
    } catch {
      // local fallback already written
    }
  }
}

export async function getReceipt(id: string): Promise<SignedDocketlatchReceipt | null> {
  const cleanId = id.replace(/[^a-zA-Z0-9]/g, "");
  if (!cleanId) return null;

  const map = readLocalMap();
  if (map[cleanId]) return map[cleanId];

  if (hasBlobToken()) {
    try {
      const { blobs } = await list({ prefix: `${BLOB_PREFIX}${cleanId}.json`, limit: 1 });
      const blob = blobs[0];
      if (blob) {
        const res = await fetch(blob.url, { cache: "no-store" });
        if (res.ok) {
          const parsed = (await res.json()) as SignedDocketlatchReceipt;
          map[cleanId] = parsed;
          writeLocalMap(map);
          return parsed;
        }
      }
    } catch {
      // ignore
    }
  }
  return null;
}

export async function listLedger(limit = 16): Promise<LedgerEntry[]> {
  const map = readLocalMap();

  if (hasBlobToken()) {
    try {
      const { blobs } = await list({ prefix: BLOB_PREFIX, limit: 30 });
      await Promise.all(
        blobs.map(async (blob) => {
          const match = blob.pathname.match(/([^/]+)\.json$/);
          const id = match?.[1];
          if (!id || map[id]) return;
          try {
            const res = await fetch(blob.url, { cache: "no-store" });
            if (res.ok) {
              map[id] = (await res.json()) as SignedDocketlatchReceipt;
            }
          } catch {
            // ignore
          }
        })
      );
    } catch {
      // ignore
    }
  }

  return Object.values(map)
    .sort((a, b) => b.payload.issuedAt.localeCompare(a.payload.issuedAt))
    .slice(0, limit)
    .map(toLedgerEntry);
}
