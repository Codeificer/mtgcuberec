"use client";

export function SignOutButton() {
  async function signOut() {
    await fetch("/api/auth/signout", { method: "POST" });
    window.location.assign("/auth/signin");
  }
  return <button className="nav-signout" onClick={signOut}>Sign out</button>;
}
