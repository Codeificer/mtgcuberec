import { redirect } from "next/navigation";
import { OtpForm } from "@/components/otp-form";
import { getAdminIdentity } from "@/lib/auth";
import { normalizeAdminReturnPath } from "@/lib/access-policy.mjs";

export const metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function SignInPage({ searchParams }: { searchParams: { returnTo?: string | string[] } }) {
  const returnTo = normalizeAdminReturnPath(searchParams.returnTo);
  const identity = await getAdminIdentity();
  if (identity.user) redirect(returnTo);
  if (identity.authenticated) redirect("/forbidden");
  return <div className="auth-page"><OtpForm returnTo={returnTo} /></div>;
}
