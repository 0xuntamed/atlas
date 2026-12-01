"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

type Phase = "idle" | "loading" | "done";

/**
 * Thin brass bar across the top of the viewport. Starts the moment an internal
 * link is clicked and finishes when the new route has rendered, so a slow route
 * (first compile in dev, a heavy chunk like the globe) never feels frozen.
 */
export function NavProgress() {
  const pathname = usePathname();
  const [phase, setPhase] = useState<Phase>("idle");
  const timers = useRef<number[]>([]);

  const clear = () => {
    timers.current.forEach(window.clearTimeout);
    timers.current = [];
  };

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download"))
        return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname) return;
      clear();
      setPhase("loading");
      // Safety net: never leave the bar hanging if navigation is aborted.
      timers.current.push(window.setTimeout(() => setPhase("idle"), 15000));
    };
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      clear();
    };
  }, []);

  // The route changed: complete the bar, then fade it out.
  useEffect(() => {
    setPhase((p) => (p === "loading" ? "done" : p));
  }, [pathname]);

  useEffect(() => {
    if (phase !== "done") return;
    clear();
    timers.current.push(window.setTimeout(() => setPhase("idle"), 350));
  }, [phase]);

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5"
    >
      <div
        className="h-full origin-left bg-brass-bright shadow-[0_0_8px_#d8b25a]"
        style={{
          width: phase === "idle" ? "0%" : phase === "done" ? "100%" : "85%",
          opacity: phase === "done" || phase === "idle" ? 0 : 1,
          transition:
            phase === "loading"
              ? "width 8s cubic-bezier(0.1, 0.6, 0.2, 1)"
              : phase === "done"
                ? "width 0.2s ease-out, opacity 0.3s ease 0.15s"
                : "none",
        }}
      />
    </div>
  );
}
