import { SignOutButton } from "@/components/sign-out-button";

export const metadata = { title: "Access denied" };

export default function ForbiddenPage() {
  return (
    <div className="auth-page">
      <section className="auth-card">
        <p className="eyebrow">Access denied</p>
        <h1>Moderation access required</h1>
        <p className="lede">Your account is signed in, but it is not a platform administrator and has no active site moderation grant.</p>
        <SignOutButton />
      </section>
    </div>
  );
}
