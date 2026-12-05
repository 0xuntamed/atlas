"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { ArrowRight } from "@/components/ui/icons";

const TABS = [
  { href: "/trips", label: "Trips" },
  { href: "/saved", label: "Saved" },
];

/**
 * Trips and saved places are one sheet with two tabs; countries to explore
 * sit at the end of the same rule, since that's where trips and saves begin.
 */
export function TripsTabs() {
  const pathname = usePathname();
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-ink/15">
      <nav aria-label="Trips sections" className="flex gap-1">
        {TABS.map((t) => {
          const active = pathname === t.href;
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={clsx(
                "relative -mb-px px-3 py-2 font-mono text-[0.68rem] font-medium uppercase tracking-label transition",
                active ? "text-brass-ink" : "text-ink/70 hover:text-ink",
              )}
            >
              {t.label}
              <span
                aria-hidden
                className={clsx(
                  "absolute inset-x-3 bottom-0 h-px bg-brass-ink transition-opacity",
                  active ? "opacity-100" : "opacity-0",
                )}
              />
            </Link>
          );
        })}
      </nav>
      <Link
        href="/countries"
        className="inline-flex items-center gap-1.5 pb-2 font-mono text-[0.68rem] font-medium uppercase tracking-label text-ink/70 transition hover:text-brass-ink"
      >
        Explore<span className="hidden sm:inline"> countries</span>
        <ArrowRight size={12} />
      </Link>
    </div>
  );
}
