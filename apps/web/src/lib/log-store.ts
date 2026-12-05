/**
 * The Log's memory on this device. The puzzle itself is stateless on the
 * server, so the browser keeps the day's guesses (to resume) and a history of
 * finished puzzles (stamps and streak). Everything here may be missing — a
 * private window, cleared storage — and every reader copes with that.
 *
 * When someone is signed in, finished puzzles are also sent to their account
 * (with their guesses, so the server can check them) and marked as synced.
 */

const KEY = "atlas.log.v1";

export interface LogRecord {
  no: number;
  date: string; // YYYY-MM-DD, the puzzle's UTC date
  code: string;
  name: string;
  status: "solved" | "failed";
  cluesUsed: number;
  /** The guesses that finished it; the server replays them to keep the result. */
  guesses?: string[];
  /** True once the result is on the signed-in account. */
  synced?: boolean;
}

interface LogStore {
  guesses: Record<string, string[]>;
  history: LogRecord[];
}

const empty = (): LogStore => ({ guesses: {}, history: [] });

function load(): LogStore {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return empty();
    const parsed = JSON.parse(raw) as Partial<LogStore>;
    return {
      guesses: parsed.guesses ?? {},
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return empty();
  }
}

function save(store: LogStore) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* storage full or blocked: the game still plays, it just won't resume */
  }
}

export function savedGuesses(no: number): string[] {
  return load().guesses[String(no)] ?? [];
}

export function saveGuesses(no: number, guesses: string[]) {
  const store = load();
  // Keep only the last few puzzles' in-progress guesses.
  const kept = Object.fromEntries(
    Object.entries(store.guesses).filter(([k]) => Number(k) >= no - 2),
  );
  kept[String(no)] = guesses;
  save({ ...store, guesses: kept });
}

export function recordResult(rec: LogRecord) {
  const store = load();
  if (store.history.some((h) => h.no === rec.no)) return;
  save({ ...store, history: [...store.history, rec] });
}

export function logHistory(): LogRecord[] {
  return load().history.sort((a, b) => a.no - b.no);
}

/** Finished puzzles not yet on the account that can still be sent. */
export function unsyncedRecords(): LogRecord[] {
  const store = load();
  return store.history
    .filter((h) => !h.synced)
    // Records from before accounts carried no guesses; the day's saved
    // guesses fill them in while they're still kept.
    .map((h) => ({ ...h, guesses: h.guesses ?? store.guesses[String(h.no)] }))
    .filter((h) => h.guesses?.length);
}

export function markSynced(nos: number[]) {
  if (nos.length === 0) return;
  const done = new Set(nos);
  const store = load();
  save({
    ...store,
    history: store.history.map((h) => (done.has(h.no) ? { ...h, synced: true } : h)),
  });
}

/**
 * The account's results plus anything still only on this device. The
 * account wins where both have the same puzzle.
 */
export function mergeRecords(
  account: LogRecord[],
  device: LogRecord[],
): { records: LogRecord[]; deviceOnly: number } {
  const byNo = new Map(account.map((r) => [r.no, r]));
  let deviceOnly = 0;
  for (const r of device) {
    if (!byNo.has(r.no)) {
      byNo.set(r.no, r);
      deviceOnly += 1;
    }
  }
  return {
    records: [...byNo.values()].sort((a, b) => a.no - b.no),
    deviceOnly,
  };
}

/**
 * Consecutive solved puzzles ending today — or ending yesterday, so a streak
 * isn't shown as broken before today's puzzle has been played.
 */
export function streakFor(history: LogRecord[], today: number): number {
  const solved = new Set(
    history.filter((h) => h.status === "solved").map((h) => h.no),
  );
  let n = solved.has(today) ? today : today - 1;
  let streak = 0;
  while (solved.has(n)) {
    streak += 1;
    n -= 1;
  }
  return streak;
}

/** Spoiler-free share text: misses, passes and the hit, never the country. */
export function shareText(
  no: number,
  marks: ("miss" | "pass" | "hit")[],
  solved: boolean,
  url: string,
): string {
  const glyph = { miss: "✕", pass: "–", hit: "◆" };
  const row = [
    ...marks.map((m) => glyph[m]),
    ...Array(Math.max(0, 6 - marks.length)).fill("·"),
  ].join(" ");
  const score = solved ? `${marks.length}/6` : "X/6";
  return `ATLAS Log No. ${no} · ${score}\n${row}\n${url}`;
}
