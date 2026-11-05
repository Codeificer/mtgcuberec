import Link from "next/link";

/**
 * Compatibility fallback for a development server that compiled the old auth
 * pages before the shared-account redirect was introduced. New routes do not
 * render this component.
 */
export function AuthForm() {
  return (
    <div className="form-card">
      <p className="eyebrow">Shared account</p>
      <h1>Continue with MTGCubeRec</h1>
      <p>TCGRec now uses the same passwordless account as MTGCubeRec.</p>
      <Link className="button" href="/auth/signin?returnTo=/">
        Continue to sign in
      </Link>
    </div>
  );
}
