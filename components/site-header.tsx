"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/share", label: "TempShare" },
  { href: "/help", label: "Help" },
];

export function SiteHeader({ variant = "chat" }: { variant?: "chat" | "share" }) {
  const pathname = usePathname();

  return (
    <header className="safe-top sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2.5 rounded-xl pr-2 font-bold tracking-tight text-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <BrandMark variant={variant} size="sm" />
          <span className="text-[15px] sm:text-base">
            {variant === "share" ? "TempShare" : "TempChat"}
          </span>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-1.5" aria-label="Main">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-10 items-center rounded-xl px-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-3.5",
                  active
                    ? "bg-primary/10 text-primary dark:bg-primary/20 dark:text-indigo-200"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground"
                )}
              >
                {link.label}
              </Link>
            );
          })}
          <Link
            href="/create"
            className="ml-1 hidden min-h-10 items-center rounded-xl bg-primary px-3.5 text-sm font-semibold text-primary-foreground shadow-sm transition-all hover:bg-primary/90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:inline-flex"
          >
            New Room
          </Link>
          <ThemeToggle className="ml-1" />
        </nav>
      </div>
    </header>
  );
}
