import { OtpForm } from "@/components/otp-form";
import { normalizeReturnPath } from "@/lib/shared-auth";

export const metadata = { title: "Sign in · TCGRec" };

export default function SignInPage({
  searchParams,
}: {
  searchParams: { returnTo?: string | string[] };
}) {
  const returnTo = normalizeReturnPath(searchParams.returnTo);

  return (
    <OtpForm
      heading="Sign in to TCGRec"
      description="Enter your email or phone. We'll send a one-time code — no password needed."
      returnTo={returnTo}
      mode="signin"
    />
  );
}
