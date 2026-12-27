import { sha256Hex } from "./hmac";
import { primusCredentials } from "./secrets";
import { SEC_USER_AGENT } from "./sec";
import type { PrimusAttestationRecord, SourceProofRecord } from "./types";

type PrimusClient = {
  init: (
    appId: string,
    appSecret?: string,
    modeOrOptions?:
      | "auto"
      | "native"
      | "wasm"
      | { backend?: "auto" | "native" | "wasm"; concurrency?: number; logLevel?: "debug" | "info" | "perf" | "error" }
  ) => Promise<unknown>;
  generateRequestParams: (
    request: { url: string; method: string; header: Record<string, string>; body: string },
    responseResolves: { keyName: string; parsePath: string; parseType?: string }[],
    options?: { sslCipher?: string }
  ) => {
    setAttMode: (mode: { algorithmType: "proxytls"; resultType?: "plain" }) => void;
    setSslCipher: (cipher: string) => void;
  };
  startAttestation: (
    request: unknown,
    options?: { timeout?: number; proveLargeData?: boolean }
  ) => Promise<Record<string, unknown>>;
  verifyAttestation: (attestation: Record<string, unknown>) => boolean;
  close: () => Promise<void>;
};

const PROXY_SSL_CIPHER = "ECDHE-RSA-AES128-GCM-SHA256";

export const SEC_ATTESTATION_SOURCE_LABEL =
  "U.S. SEC EDGAR Full Text Search entity index, Primus zkTLS attested";

// The data.sec.gov submissions feed is too large for the Primus proxytls plain client
// and fails there, so the live attestation targets the official SEC EDGAR entity
// lookup on efts.sec.gov for the same CIK. The attested URL carries the CIK and the
// revealed entity record ties the signed response back to that filer.
export function buildSecAttestationUrl(cik: string): string {
  const padded = cik.replace(/\D/g, "").padStart(10, "0");
  return `https://efts.sec.gov/LATEST/search-index?keysTyped=${padded}`;
}

let clientPromise: Promise<PrimusClient> | null = null;

async function loadClient(): Promise<PrimusClient> {
  const creds = primusCredentials();
  if (!creds.live || !creds.appId || !creds.appSecret) {
    throw new Error("Primus credentials are not configured.");
  }
  if (!clientPromise) {
    clientPromise = (async () => {
      const mod = (await import("@primuslabs/zktls-core-sdk")) as {
        PrimusCoreTLS: new () => PrimusClient;
      };
      const client = new mod.PrimusCoreTLS();
      await client.init(creds.appId!, creds.appSecret!, {
        backend: "wasm",
        concurrency: 2,
        logLevel: "error",
      });
      return client;
    })().catch((err) => {
      clientPromise = null;
      throw err;
    });
  }
  return clientPromise;
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asAttestation(raw: Record<string, unknown>): PrimusAttestationRecord {
  const req = (raw.request ?? {}) as Record<string, unknown>;
  const resolves = Array.isArray(raw.reponseResolve)
    ? raw.reponseResolve.map((item) => {
        const rec = (item ?? {}) as Record<string, unknown>;
        return {
          keyName: String(rec.keyName ?? ""),
          parseType: String(rec.parseType ?? ""),
          parsePath: String(rec.parsePath ?? ""),
        };
      })
    : [];
  const attestors = Array.isArray(raw.attestors)
    ? raw.attestors.map((item) => {
        const rec = (item ?? {}) as Record<string, unknown>;
        return {
          attestorAddr: String(rec.attestorAddr ?? ""),
          url: String(rec.url ?? ""),
        };
      })
    : [];
  return {
    recipient: String(raw.recipient ?? ""),
    timestamp: Number(raw.timestamp ?? 0),
    data: typeof raw.data === "string" ? raw.data : JSON.stringify(raw.data ?? {}),
    request: {
      url: String(req.url ?? ""),
      method: String(req.method ?? "GET"),
      header: typeof req.header === "string" ? req.header : JSON.stringify(req.header ?? {}),
      body: asString(req.body),
    },
    reponseResolve: resolves,
    attestors,
    signatures: Array.isArray(raw.signatures) ? raw.signatures.map(String) : [],
    attConditions: asString(raw.attConditions),
    additionParams: asString(raw.additionParams),
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readRevealedEntity(data: string): { cik: string; entity: string; tickers: string } {
  try {
    const parsed = JSON.parse(data) as Record<string, unknown>;
    return {
      cik: String(parsed.entityCik ?? ""),
      entity: String(parsed.entityName ?? ""),
      tickers: String(parsed.tickers ?? ""),
    };
  } catch {
    return { cik: "", entity: "", tickers: "" };
  }
}

export async function verifyPrimusRecord(
  attestation: PrimusAttestationRecord | null | undefined
): Promise<boolean> {
  if (!attestation) return false;
  if (!primusCredentials().live) return false;
  if (!Array.isArray(attestation.signatures) || attestation.signatures.length === 0) return false;
  if (typeof attestation.attConditions !== "string" || typeof attestation.additionParams !== "string") {
    return false;
  }
  try {
    const client = await loadClient();
    return client.verifyAttestation({
      recipient: attestation.recipient,
      request: {
        url: attestation.request.url,
        header: attestation.request.header ?? "",
        method: attestation.request.method,
        body: attestation.request.body ?? "",
      },
      reponseResolve: attestation.reponseResolve,
      data: attestation.data,
      attConditions: attestation.attConditions,
      timestamp: attestation.timestamp,
      additionParams: attestation.additionParams,
      attestors: attestation.attestors,
      signatures: attestation.signatures,
    });
  } catch {
    return false;
  }
}

export async function attestSecSource(
  cik: string,
  snapshotCanonical: string
): Promise<SourceProofRecord> {
  const sourceUrl = buildSecAttestationUrl(cik);
  const responseDigestSha256 = sha256Hex(snapshotCanonical);
  const creds = primusCredentials();

  if (!creds.live) {
    return {
      mode: "preview",
      verified: false,
      algorithm: "proxytls",
      sourceLabel: SEC_ATTESTATION_SOURCE_LABEL,
      sourceUrl,
      attestorAddress: null,
      attestationTimestamp: null,
      responseDigestSha256,
      attestation: null,
      attestor: null,
      signature: null,
      timestamp: null,
      attData: null,
      note: "Sealed in Preview Mode with SHA256 digest and HMAC signature. Live Primus zkTLS attestation activates automatically when Docketlatch Primus keys are connected.",
    };
  }

  const expectedCik = String(Number(cik.replace(/\D/g, "")));
  let lastError = "Attestation unavailable";

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const client = await loadClient();
      const params = client.generateRequestParams(
        {
          url: sourceUrl,
          method: "GET",
          header: {
            "User-Agent": SEC_USER_AGENT,
            Accept: "application/json",
          },
          body: "",
        },
        [
          { keyName: "entityCik", parsePath: "$.hits.hits[0]._id", parseType: "json" },
          { keyName: "entityName", parsePath: "$.hits.hits[0]._source.entity", parseType: "json" },
          { keyName: "tickers", parsePath: "$.hits.hits[0]._source.tickers", parseType: "json" },
        ],
        { sslCipher: PROXY_SSL_CIPHER }
      );
      params.setAttMode({ algorithmType: "proxytls", resultType: "plain" });
      params.setSslCipher(PROXY_SSL_CIPHER);
      const raw = await client.startAttestation(params, { timeout: 60000 });
      const verified = client.verifyAttestation(raw);
      if (!verified) {
        throw new Error("Primus signature verification did not pass.");
      }
      const att = asAttestation(raw);
      const revealed = readRevealedEntity(att.data);
      if (revealed.cik !== expectedCik) {
        throw new Error("Attested SEC entity does not match the requested CIK.");
      }
      return {
        mode: "live",
        verified: true,
        algorithm: "proxytls",
        sourceLabel: SEC_ATTESTATION_SOURCE_LABEL,
        sourceUrl,
        attestorAddress: att.attestors[0]?.attestorAddr ?? null,
        attestationTimestamp: att.timestamp || Date.now(),
        responseDigestSha256,
        attestation: att,
        attestor: att.attestors[0]?.attestorAddr ?? null,
        signature: att.signatures[0] ?? null,
        timestamp: att.timestamp || Date.now(),
        attData: att.data,
        note: `Verified live through Primus zkTLS proxy attestation against the U.S. SEC EDGAR entity index for ${revealed.entity || "this filer"}.`,
      };
    } catch (err) {
      lastError = err instanceof Error ? err.message : "Attestation unavailable";
      if (attempt < 2) await sleep(800 * (attempt + 1));
    }
  }

  return {
    mode: "preview",
    verified: false,
    algorithm: "proxytls",
    sourceLabel: SEC_ATTESTATION_SOURCE_LABEL,
    sourceUrl,
    attestorAddress: null,
    attestationTimestamp: null,
    responseDigestSha256,
    attestation: null,
    attestor: null,
    signature: null,
    timestamp: null,
    attData: null,
    note: `Live Primus attestation did not complete, so this receipt is sealed with SHA256 digest and HMAC signature (${lastError.replace(/[\-_]+/g, " ")}).`,
  };
}
