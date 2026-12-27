import { NextRequest, NextResponse } from "next/server";
import { sealFilingReceipt } from "@/lib/receipt";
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
      ticker?: string;
      cik?: string;
      actorLabel?: string;
    };
    const lookup = body.ticker || body.cik || "AAPL";
    const dossier = await fetchCompanyDossier(lookup);
    const receipt = await sealFilingReceipt(dossier, body.actorLabel);
    await saveReceipt(receipt);
    return NextResponse.json({ ...proofSummary(receipt), receiptId: receipt.payload.id, receipt, dossier });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unable to seal SEC filing receipt.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
