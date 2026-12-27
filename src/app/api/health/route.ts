import { NextResponse } from "next/server";
import { primusCredentials } from "@/lib/secrets";

export const dynamic = "force-dynamic";

export async function GET() {
  const creds = primusCredentials();
  return NextResponse.json({
    status: "ok",
    app: "Docketlatch",
    mode: creds.live ? "live" : "preview",
    primusLive: creds.live,
    timestamp: new Date().toISOString(),
  });
}
