import { NextResponse } from "next/server";
import { primusCredentials } from "@/lib/secrets";

export const dynamic = "force-dynamic";

export async function GET() {
  const creds = primusCredentials();
  return NextResponse.json({
    status: "ok",
    app: "Docketlatch",
    mode: creds.live ? "live" : "preview",
    label: creds.live ? "Live on Primus" : "Preview Mode",
    primusLive: creds.live,
    attestationSource: "U.S. SEC EDGAR Full Text Search entity index",
    timestamp: new Date().toISOString(),
  });
}
