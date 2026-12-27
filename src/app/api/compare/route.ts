import { NextRequest, NextResponse } from "next/server";
import { sealComparisonReceipt } from "@/lib/receipt";
import { fetchCompanyDossier } from "@/lib/sec";
import { saveReceipt } from "@/lib/store";

function proofSummary(receipt: { payload: { sourceProof: { mode: string; attestorAddress: string | null; attestationTimestamp: number | null; attestation: { signatures: string[]; data: string } | null } } }) {
  const proof = receipt.payload.sourceProof;
  return {
    mode: proof.mode,
    attestor: proof.attestorAddress,
    signature: proof.attestation?.signatures?.[0] ?? null,
    timestamp: proof.attestationTimestamp,
    attData: proof.attestation?.data ?? null,
  };
}

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      leftTicker?: string;
      rightTicker?: string;
      actorLabel?: string;
    };
    const leftKey = body.leftTicker || "AAPL";
    const rightKey = body.rightTicker || "NVDA";
    const [left, right] = await Promise.all([
      fetchCompanyDossier(leftKey),
      fetchCompanyDossier(rightKey),
    ]);
    const receipt = await sealComparisonReceipt(left, right, body.actorLabel);
    await saveReceipt(receipt);
    return NextResponse.json({ ...proofSummary(receipt), receiptId: receipt.payload.id, receipt, left, right });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unable to compare SEC filers.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
