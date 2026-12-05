"use client";

import { useAuth } from "@clerk/nextjs";
import { isMockAuth } from "./auth-mode";

/**
 * Whether there's an account to keep things on. In mock mode the shared dev
 * user is always "signed in". The hook is picked once at module load so a
 * Clerk hook is never called outside a ClerkProvider.
 */
interface SignedIn {
  ready: boolean;
  signedIn: boolean;
  /** Who is signed in, or null. Changes when the account changes. */
  userId: string | null;
}

function useClerkSignedIn(): SignedIn {
  const { isLoaded, isSignedIn, userId } = useAuth();
  return { ready: isLoaded, signedIn: Boolean(isSignedIn), userId: userId ?? null };
}

function useMockSignedIn(): SignedIn {
  return { ready: true, signedIn: true, userId: "mock" };
}

export const useSignedIn = isMockAuth ? useMockSignedIn : useClerkSignedIn;
