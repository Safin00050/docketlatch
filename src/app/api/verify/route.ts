import { NextRequest, NextResponse } from "next/server";
import { verifyPrimusRecord } from "@/lib/primus";
import { verifySignedReceipt } from "@/lib/receipt";
import type { SignedDocketlatchReceipt } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { receipt?: unknown };
    const candidate = body.receipt ?? body;
    const result = verifySignedReceipt(candidate);

    let primusSignatureValid = result.checks.primusVerified;
    if (result.checks.structureValid) {
      const receipt = candidate as SignedDocketlatchReceipt;
      const proof = receipt.payload.sourceProof;
      if (proof.mode === "live" && proof.attestation) {
        primusSignatureValid = proof.verified && (await verifyPrimusRecord(proof.attestation));
      }
    }

    return NextResponse.json({
      ...result,
      checks: { ...result.checks, primusVerified: primusSignatureValid },
      valid: result.valid && (primusSignatureValid || !isLive(candidate)),
    });
  } catch {
    return NextResponse.json(
      {
        valid: false,
        checks: {
          structureValid: false,
          digestMatches: false,
          signatureValid: false,
          primusVerified: false,
        },
        computedDigest: null,
        reason: "Invalid JSON payload supplied for verification.",
      },
      { status: 400 }
    );
  }
}

function isLive(candidate: unknown): boolean {
  if (!candidate || typeof candidate !== "object") return false;
  const receipt = candidate as Partial<SignedDocketlatchReceipt>;
  return receipt.payload?.sourceProof?.mode === "live";
}
