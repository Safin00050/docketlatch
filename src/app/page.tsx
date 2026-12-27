import { DocketlatchWorkbench } from "@/components/DocketlatchWorkbench";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { FEATURED_COMPANIES, fetchCompanyDossier } from "@/lib/sec";
import { primusCredentials } from "@/lib/secrets";
import { listLedger } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const creds = primusCredentials();
  const [appleDossier, nvidiaDossier, ledger] = await Promise.all([
    fetchCompanyDossier("AAPL"),
    fetchCompanyDossier("NVDA"),
    listLedger(12),
  ]);

  return (
    <>
      <SiteHeader primusLive={creds.live} />
      <DocketlatchWorkbench
        initialDossier={appleDossier}
        initialCompareRight={nvidiaDossier}
        featuredCompanies={FEATURED_COMPANIES}
        initialLedger={ledger}
        primusLive={creds.live}
      />
      <SiteFooter />
    </>
  );
}
