import { UserMenu } from "@/components/user-menu";

export function Header() {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-black/70 bg-background/85 px-4 backdrop-blur-xl md:px-8">
      {/* Spacer for mobile hamburger button */}
      <div className="w-10 md:w-0" />
      <div className="flex-1">
        <p className="hidden text-[0.65rem] font-medium uppercase tracking-[0.18em] text-foreground/55 md:block">
          Personal health protocol
        </p>
      </div>
      <UserMenu />
    </header>
  );
}
