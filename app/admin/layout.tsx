import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { AppHeader } from "@/components/layout/app-header";
import { PresenceHeartbeat } from "@/components/layout/presence-heartbeat";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  // Server-side authorization guard (PRD Section 5.3 & TC-03)
  if (user.role !== "admin") {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader user={user} mode="admin" />
      <PresenceHeartbeat />
      {children}
    </div>
  );
}
