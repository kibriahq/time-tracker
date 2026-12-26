"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/reports", label: "Reports" },
] as const;

export default function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-gray-500/20 bg-background/80 backdrop-blur-md">
      <div className="max-w-4xl mx-auto px-6 h-14 flex items-center justify-between gap-4">
        <Link
          href="/"
          className="flex items-center gap-2.5 font-semibold tracking-tight text-sm sm:text-base hover:opacity-85 transition-opacity"
        >
          <span
            aria-hidden="true"
            className="flex items-end gap-0.5 h-5 w-5 rounded-md bg-gray-500/10 border border-gray-500/20 p-1"
          >
            <span className="w-1 h-full rounded-[1px] bg-[#22c55e]" />
            <span className="w-1 h-2/3 rounded-[1px] bg-[#9ca3af]" />
            <span className="w-1 h-1/2 rounded-[1px] bg-[#ef4444]" />
          </span>
          <span>Time Tracker</span>
        </Link>

        <nav
          aria-label="Primary"
          className="inline-flex items-center gap-1 rounded-lg border border-gray-500/25 p-1"
        >
          {NAV_LINKS.map(({ href, label }) => {
            const isActive =
              href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

            return (
              <Link
                key={href}
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={`px-3 py-1 text-sm rounded-md transition-colors ${
                  isActive
                    ? "bg-foreground text-background font-medium"
                    : "text-gray-500 hover:text-foreground"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
