import { OtpForm } from "@/components/otp-form";
import { normalizeReturnPath } from "@/lib/shared-auth";

export const metadata = { title: "Sign up · TCGRec" };

export default function SignUpPage({
  searchParams,
}: {
  searchParams: { returnTo?: string | string[] };
}) {
  const returnTo = normalizeReturnPath(searchParams.returnTo);
  const isSellerSignup = returnTo === "/sell";

  return (
    <OtpForm
      heading={isSellerSignup ? "Create your seller account" : "Create your TCGRec account"}
      description={isSellerSignup ? "Verify your email with a one-time code. Then we'll bring you back to set up your shop and shipping." : "Enter your email or phone to get started. No password required — we'll send you a code."}
      returnTo={returnTo}
      mode="signup"
      emailOnly={isSellerSignup}
    />
  );
}
