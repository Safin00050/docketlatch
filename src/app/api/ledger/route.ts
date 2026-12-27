import { NextResponse } from "next/server";
import { listLedger } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const entries = await listLedger(18);
  return NextResponse.json({ entries });
}
