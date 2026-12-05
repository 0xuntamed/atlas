import { env } from "../../env";
import { LOG_POOL } from "./log.pool";

/**
 * Which country belongs to which day. Puzzle No. 1 is 1 Dec 2026 (UTC) and the
 * number goes up by one each UTC midnight. The pool is walked in a shuffled
 * order, so no country repeats until every one has been used; then a fresh
 * shuffle starts the next cycle.
 */

const EPOCH = Date.UTC(2026, 11, 1);
const DAY_MS = 86_400_000;

export function puzzleNoFor(now: number = Date.now()): number {
  return Math.max(1, Math.floor((now - EPOCH) / DAY_MS) + 1);
}

/** The puzzle's UTC date as YYYY-MM-DD. */
export function dateFor(no: number): string {
  return new Date(EPOCH + (no - 1) * DAY_MS).toISOString().slice(0, 10);
}

/** When the puzzle after `no` opens. */
export function nextOpensAt(no: number): string {
  return new Date(EPOCH + no * DAY_MS).toISOString();
}

// FNV-1a: turns the seed string into a 32-bit number.
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// mulberry32: small, fast, deterministic PRNG.
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SEED = hash(env.LOG_SEED || "atlas-log");
const cycles = new Map<number, string[]>();

function orderFor(cycle: number): string[] {
  const cached = cycles.get(cycle);
  if (cached) return cached;
  const order = [...LOG_POOL];
  const next = rng(SEED ^ Math.imul(cycle + 1, 0x9e3779b1));
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  cycles.set(cycle, order);
  return order;
}

/** The hidden country (ISO alpha-2) for a puzzle number. */
export function answerFor(no: number): string {
  const index = (no - 1) % LOG_POOL.length;
  const cycle = Math.floor((no - 1) / LOG_POOL.length);
  return orderFor(cycle)[index]!;
}
