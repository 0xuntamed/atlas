"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ClerkProvider, SignedIn, SignedOut, UserButton } from "@clerk/nextjs";
import { isMockAuth } from "@/lib/auth-mode";
import { Stamp } from "@/components/ui/icons";

/**
 * Clerk's screens dressed as journal pages: ink on parchment, a brass focus,
 * square corners, the app's own fonts.
 */
const APPEARANCE = {
  variables: {
    colorPrimary: "#12100e",
    colorText: "#12100e",
    colorTextSecondary: "rgba(18,16,14,0.7)",
    colorBackground: "#fbf9f4",
    colorInputBackground: "#ffffff",
    colorInputText: "#12100e",
    colorDanger: "#9b2c2c",
    borderRadius: "2px",
    fontFamily: "var(--font-sans), system-ui, sans-serif",
  },
  elements: {
    card: "shadow-none border border-ink/15",
    headerTitle: "font-display tracking-[0.025em]",
    formButtonPrimary: "font-mono uppercase tracking-label text-[0.68rem]",
    footerActionLink: "text-brass-ink hover:text-brass-ink",
  },
};

/** Wraps the app in ClerkProvider, or nothing when running in mock mode. */
export function AuthProvider({ children }: { children: ReactNode }) {
  if (isMockAuth) return <>{children}</>;
  return (
    <ClerkProvider
      appearance={APPEARANCE}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      // With no ?redirect_url, land where carried-over stamps show.
      signInFallbackRedirectUrl="/passport"
      signUpFallbackRedirectUrl="/passport"
      afterSignOutUrl="/"
    >
      {children}
    </ClerkProvider>
  );
}

/**
 * Header auth control. Primary navigation lives in the site header; this only
 * renders the identity affordance (a "dev" mark in mock mode, Clerk's user
 * button or a sign-in link otherwise).
 */
export function HeaderAuth({ onChart = false }: { onChart?: boolean }) {
  if (isMockAuth) {
    // The profile lives under your name; in mock mode the name is "dev".
    return (
      <Link
        href="/profile"
        title="Your profile (mock auth — shared dev user)"
        className={clsx(
          "inline-flex items-center gap-1.5 border px-2 py-1 font-mono text-[0.62rem] uppercase tracking-label transition",
          onChart
            ? "border-graticule/30 text-parchment/70 hover:text-parchment"
            : "border-ink/20 text-ink/70 hover:border-brass-ink hover:text-brass-ink",
        )}
      >
        <span
          aria-hidden
          className={clsx(
            "h-1.5 w-1.5 rounded-full",
            onChart ? "bg-brass-bright" : "bg-brass-ink",
          )}
        />
        dev
      </Link>
    );
  }
  return (
    <>
      <SignedIn>
        <UserButton>
          <UserButton.MenuItems>
            <UserButton.Link
              label="Your profile"
              labelIcon={<Stamp size={14} />}
              href="/profile"
            />
          </UserButton.MenuItems>
        </UserButton>
      </SignedIn>
      <SignedOut>
        <Link
          href="/sign-in"
          className={clsx(
            "font-mono text-[0.68rem] font-medium uppercase tracking-label transition",
            onChart
              ? "text-parchment/70 hover:text-parchment"
              : "text-ink/70 hover:text-ink",
          )}
        >
          Sign in
        </Link>
      </SignedOut>
    </>
  );
}
