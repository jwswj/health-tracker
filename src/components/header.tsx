import { UserMenu } from "@/components/user-menu";

export function Header() {
  return (
    <header className="flex h-14 items-center justify-between border-b bg-background px-6">
      <div />
      <UserMenu />
    </header>
  );
}
