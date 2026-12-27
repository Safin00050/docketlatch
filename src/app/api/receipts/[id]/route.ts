import { NextRequest, NextResponse } from "next/server";
import { buildSingleSubject, verifySignedReceipt } from "@/lib/receipt";
import { fetchCompanyDossier } from "@/lib/sec";
import { getReceipt } from "@/lib/store";
import type { ComparisonReceiptSubject, SingleReceiptSubject } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const receipt = await getReceipt(id);
  if (!receipt) {
    return NextResponse.json({ error: "Receipt not found in ledger." }, { status: 404 });
  }

  const verification = verifySignedReceipt(receipt);
  const checkLive = request.nextUrl.searchParams.get("checkLive") === "1";

  if (!checkLive) {
    return NextResponse.json({ receipt, verification });
  }

  try {
    if (receipt.payload.kind === "filing") {
      const sealed = receipt.payload.subject as SingleReceiptSubject;
      const fresh = await fetchCompanyDossier(sealed.cik, true);
      const current = buildSingleSubject(fresh);
      const changed =
        current.latestAccessionDisplay !== sealed.latestAccessionDisplay ||
        current.revenueUsd !== sealed.revenueUsd ||
        current.latestForm !== sealed.latestForm;
      return NextResponse.json({
        receipt,
        verification,
        liveCheck: {
          checkedAt: fresh.fetchedAtDisplay,
          changed,
          summary: changed
            ? `New SEC EDGAR activity detected for ${sealed.ticker}: latest record is ${current.latestForm} filed ${current.latestFilingDate}.`
            : `Live U.S. SEC EDGAR matches this sealed receipt with zero filing drift for ${sealed.ticker}.`,
        },
      });
    } else {
      const sealed = receipt.payload.subject as ComparisonReceiptSubject;
      const [freshL, freshR] = await Promise.all([
        fetchCompanyDossier(sealed.left.cik, true),
        fetchCompanyDossier(sealed.right.cik, true),
      ]);
      const curL = buildSingleSubject(freshL);
      const curR = buildSingleSubject(freshR);
      const changed =
        curL.latestAccessionDisplay !== sealed.left.latestAccessionDisplay ||
        curR.latestAccessionDisplay !== sealed.right.latestAccessionDisplay;
      return NextResponse.json({
        receipt,
        verification,
        liveCheck: {
          checkedAt: freshL.fetchedAtDisplay,
          changed,
          summary: changed
            ? `New SEC EDGAR filings were published for ${sealed.left.ticker} or ${sealed.right.ticker} since this receipt was sealed.`
            : `Both ${sealed.left.ticker} and ${sealed.right.ticker} match live U.S. SEC EDGAR records with zero drift.`,
        },
      });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Live SEC check unavailable.";
    return NextResponse.json({
      receipt,
      verification,
      liveCheck: {
        checkedAt: "Just now",
        changed: false,
        summary: message,
      },
    });
  }
}
