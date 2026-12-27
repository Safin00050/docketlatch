import { LoginClient } from "@/components/LoginClient";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { primusCredentials } from "@/lib/secrets";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  const creds = primusCredentials();
  return (
    <>
      <SiteHeader primusLive={creds.live} />
      <LoginClient />
      <SiteFooter />
    </>
  );
}
