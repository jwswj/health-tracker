import { SidebarNav } from "@/components/sidebar-nav";
import { Header } from "@/components/header";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getAuthRedirect } from "@/lib/auth/routing";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  const destination = getAuthRedirect("app", user);
  if (destination) redirect(destination);

  return (
    <div className="flex h-screen overflow-hidden">
      <SidebarNav />
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <Header />
        <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-28 pt-5 md:px-8 md:pb-8 md:pt-7">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
