"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { Compass } from "@/components/ui/icons";
import { HeaderAuth } from "@/components/auth";

const NAV = [
  { href: "/log", label: "Log", also: [] as string[] },
  { href: "/atlas", label: "Atlas", also: [] },
  // Saved places are a tab inside Trips.
  { href: "/trips", label: "Trips", also: ["/saved"] },
  { href: "/passport", label: "Passport", also: [] },
];

/**
 * The chart's title strip. On the landing it sits on the night chart (dark);
 * inside the app it rules the top of the parchment page. Nav labels are mono
 * marginalia; the active route is underscored in brass.
 */
export function SiteHeader() {
  const pathname = usePathname();
  const onChart = pathname === "/";

  return (
    <header
      className={clsx(
        "relative z-20 border-b transition-colors duration-300",
        onChart
          ? "border-graticule/20 bg-chart text-parchment"
          : "border-brass/50 bg-parchment/85 text-ink backdrop-blur-[2px]",
      )}
    >
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:gap-6 sm:px-6">
        <Link
          href="/"
          className={clsx(
            "flex items-center gap-2.5 font-display text-lg font-bold tracking-[0.12em]",
            onChart ? "text-parchment" : "text-ink",
          )}
        >
          <Compass
            size={18}
            className={onChart ? "text-brass-bright" : "text-brass-ink"}
          />
          {/* On a phone the compass alone leaves room for all four tabs. */}
          <span className="sr-only sm:not-sr-only">ATLAS</span>
        </Link>

        <nav
          aria-label="Primary"
          className="-mx-1 flex min-w-0 items-center gap-0 overflow-x-auto px-1 [scrollbar-width:none] sm:gap-1 [&::-webkit-scrollbar]:hidden"
        >
          {NAV.map((item) => {
            const active = [item.href, ...item.also].some(
              (h) => pathname === h || pathname.startsWith(h + "/"),
            );
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "relative shrink-0 px-2 py-2 font-mono text-[0.68rem] font-medium uppercase tracking-label transition sm:px-2.5",
                  onChart
                    ? active
                      ? "text-brass-bright"
                      : "text-parchment/70 hover:text-parchment"
                    : active
                      ? "text-brass-ink"
                      : "text-ink/70 hover:text-ink",
                )}
              >
                {item.label}
                <span
                  aria-hidden
                  className={clsx(
                    "absolute inset-x-2 -bottom-[13px] h-px transition-opacity sm:inset-x-2.5",
                    onChart ? "bg-brass-bright" : "bg-brass-ink",
                    active ? "opacity-100" : "opacity-0",
                  )}
                />
              </Link>
            );
          })}
          <span className="ml-1 shrink-0 sm:ml-2">
            <HeaderAuth onChart={onChart} />
          </span>
        </nav>
      </div>
    </header>
  );
}
