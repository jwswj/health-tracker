import { getCurrentUser } from "@/lib/auth/current-user";
import { getAuthRedirect } from "@/lib/auth/routing";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  const destination = getAuthRedirect("auth", user);
  if (destination) redirect(destination);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="w-full max-w-md space-y-8 px-4">{children}</div>
    </div>
  );
}
