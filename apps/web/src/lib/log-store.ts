/**
 * The Log's memory on this device. The puzzle itself is stateless on the
 * server, so the browser keeps the day's guesses (to resume) and a history of
 * finished puzzles (stamps and streak). Everything here may be missing — a
 * private window, cleared storage — and every reader copes with that.
 *
 * When real sign-in lands, this history is what gets moved into the passport.
 */

const KEY = "atlas.log.v1";

export interface LogRecord {
  no: number;
  date: string; // YYYY-MM-DD, the puzzle's UTC date
  code: string;
  name: string;
  status: "solved" | "failed";
  cluesUsed: number;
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
