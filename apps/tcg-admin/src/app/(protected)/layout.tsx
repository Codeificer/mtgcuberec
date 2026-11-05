import { AdminShell } from "@/components/admin-shell";
import { requireConsoleAccess } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const user = await requireConsoleAccess();
  return <AdminShell user={user}>{children}</AdminShell>;
}
