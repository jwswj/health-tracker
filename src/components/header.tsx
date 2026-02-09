import { UserMenu } from "@/components/user-menu";

export function Header() {
  return (
    <header className="flex h-14 items-center justify-between border-b bg-background px-6">
      {/* Spacer for mobile hamburger button */}
      <div className="w-10 md:w-0" />
      <div className="flex-1" />
      <UserMenu />
    </header>
  );
}
