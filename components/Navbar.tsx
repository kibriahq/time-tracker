"use client";

import Image from "next/image";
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
          className="flex items-center gap-1.5 sm:gap-2.5 font-semibold tracking-tight text-sm sm:text-base hover:opacity-85 transition-opacity"
        >
          <Image
            src="/logo.png"
            alt="Logo"
            width={32}
            height={32}
            className="h-6 w-6 sm:h-8 sm:w-8"
          />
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
