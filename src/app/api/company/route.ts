import { NextRequest, NextResponse } from "next/server";
import { FEATURED_COMPANIES, fetchCompanyDossier, searchPublicCompanies } from "@/lib/sec";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const q = searchParams.get("q");
    if (q !== null) {
      const matches = await searchPublicCompanies(q, 10);
      return NextResponse.json({ matches });
    }

    const ticker = searchParams.get("ticker") || searchParams.get("cik") || "AAPL";
    const dossier = await fetchCompanyDossier(ticker);
    return NextResponse.json({
      dossier,
      featured: FEATURED_COMPANIES,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unable to load SEC company record.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
