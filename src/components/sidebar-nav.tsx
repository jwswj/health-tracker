"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  TestTubes,
  Sparkles,
  Clock,
  ClipboardCheck,
  Upload,
  FileText,
  Settings,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useState } from "react";

const navItems = [
  { href: "/biomarkers", label: "Biomarkers", icon: TestTubes },
  { href: "/ai-summary", label: "AI Summary", icon: Sparkles },
  { href: "/timeline", label: "Timeline", icon: Clock },
  { href: "/screenings", label: "Screenings", icon: ClipboardCheck },
  { href: "/upload", label: "Upload", icon: Upload },
  { href: "/documents", label: "Documents", icon: FileText },
  { href: "/details", label: "Details", icon: Settings },
];

export function SidebarNav() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const navContent = (
    <nav className="flex-1 space-y-1.5 px-3 py-5">
      {navItems.map((item) => {
        const isActive =
          pathname === item.href ||
          pathname.startsWith(`${item.href}/`);

        const link = (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            className={cn(
              "flex items-center gap-3 border px-3 py-2.5 text-[0.7rem] font-medium uppercase tracking-[0.14em] transition-colors",
              isActive
                ? "border-sidebar-foreground bg-sidebar-accent text-sidebar-accent-foreground"
                : "border-transparent text-sidebar-foreground/62 hover:border-sidebar-foreground/40 hover:text-sidebar-foreground",
              collapsed && "justify-center px-2"
            )}
          >
            <item.icon className="size-5 shrink-0" />
            {(!collapsed || mobileOpen) && <span>{item.label}</span>}
          </Link>
        );

        if (collapsed && !mobileOpen) {
          return (
            <Tooltip key={item.href}>
              <TooltipTrigger asChild>{link}</TooltipTrigger>
              <TooltipContent side="right">{item.label}</TooltipContent>
            </Tooltip>
          );
        }

        return link;
      })}
    </nav>
  );

  return (
    <TooltipProvider delayDuration={0}>
      {/* Mobile hamburger button */}
      <Button
        variant="ghost"
        size="icon"
        className="fixed left-3 top-3 z-50 border border-black/60 bg-background/85 text-foreground hover:bg-black hover:text-white md:hidden"
        onClick={() => setMobileOpen(!mobileOpen)}
      >
        {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
      </Button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/35 backdrop-blur-sm md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-sidebar-border bg-sidebar/95 text-sidebar-foreground backdrop-blur-xl transition-transform duration-200 md:hidden",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 items-center border-b border-sidebar-border px-4">
          <Link
            href="/biomarkers"
            className="text-sm font-medium uppercase tracking-[0.18em]"
          >
            Health Tracker
          </Link>
        </div>
        {navContent}
      </aside>

      {/* Desktop sidebar */}
      <aside
        className={cn(
          "hidden h-full flex-col border-r border-sidebar-border bg-sidebar/70 text-sidebar-foreground backdrop-blur-xl transition-all duration-200 md:flex",
          collapsed ? "w-16" : "w-56"
        )}
      >
        <div
          className={cn(
            "flex h-16 items-center border-b border-sidebar-border px-4",
            collapsed ? "justify-center" : "justify-between"
          )}
        >
          {!collapsed && (
            <Link
              href="/biomarkers"
              className="text-[0.72rem] font-medium uppercase tracking-[0.18em]"
            >
              Health Tracker
            </Link>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            className="border border-transparent hover:border-sidebar-border"
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? (
              <ChevronRight className="size-4" />
            ) : (
              <ChevronLeft className="size-4" />
            )}
          </Button>
        </div>
        {navContent}
      </aside>
    </TooltipProvider>
  );
}
