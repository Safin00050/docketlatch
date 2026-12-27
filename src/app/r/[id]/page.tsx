import Link from "next/link";
import { ReceiptDetailClient } from "@/components/ReceiptDetailClient";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { verifySignedReceipt } from "@/lib/receipt";
import { primusCredentials } from "@/lib/secrets";
import { getReceipt } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function ReceiptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const creds = primusCredentials();
  const receipt = await getReceipt(id);

  if (!receipt) {
    return (
      <>
        <SiteHeader primusLive={creds.live} />
        <main className="mx-auto max-w-2xl flex-1 px-4 py-16 text-center">
          <div className="aurora-glass-strong rounded-3xl p-8">
            <h1 className="font-display text-2xl font-extrabold text-slate-50">
              Receipt Not Found
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              No sealed SEC filing provenance receipt matches ID {id}.
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex items-center rounded-xl bg-violet-400 px-5 py-2.5 text-sm font-bold text-slate-950"
            >
              Return to Workbench
            </Link>
          </div>
        </main>
        <SiteFooter />
      </>
    );
  }

  const verification = verifySignedReceipt(receipt);

  return (
    <>
      <SiteHeader primusLive={creds.live} />
      <ReceiptDetailClient receipt={receipt} initialVerification={verification} />
      <SiteFooter />
    </>
  );
}
