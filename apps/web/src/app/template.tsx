"use client";

import { usePathname } from "next/navigation";
import { motion } from "framer-motion";

/**
 * App-wide page transition. `template.tsx` remounts on every navigation, so this
 * gives each route a quiet fade-and-rise entrance — motion that signals "you've
 * arrived somewhere", not decoration.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  // The landing choreographs its own entrance; fading it twice looks like a flash.
  // Shared stories must read at once, even before scripts load on a slow phone.
  const pathname = usePathname();
  if (pathname === "/" || pathname.startsWith("/s/")) return <>{children}</>;
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
