"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LOG_PASS, type LogStateDTO } from "@atlas/types";
import { PassportStamp } from "@/components/passport-stamp";
import { Button } from "@/components/ui/primitives";
import { shareText } from "@/lib/log-store";
import { useSignedIn } from "@/lib/use-signed-in";

function untilText(nextAt: string, now: number): string | null {
  const ms = new Date(nextAt).getTime() - now;
  if (ms <= 0) return null;
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h > 0 ? `${h} h ${m} m` : `${Math.max(1, m)} m`;
}

/**
 * The end of a puzzle: the stamp (when solved), spoiler-free share text and
 * the wait until tomorrow's country.
 */
export function LogResult({
  state,
  streak,
  onNewDay,
}: {
  state: LogStateDTO;
  streak: number;
  onNewDay: () => void;
}) {
  const solved = state.status === "solved";
  const answer = state.answer!;
  const { ready, signedIn } = useSignedIn();
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  const until = untilText(state.nextAt, now);
  const marks = state.guesses.map((g) =>
    g.correct ? ("hit" as const) : g.code === LOG_PASS ? ("pass" as const) : ("miss" as const),
  );
  const text = shareText(state.no, marks, solved, `${origin}/log`);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("done");
    } catch {
      setCopied("failed");
    }
    window.setTimeout(() => setCopied("idle"), 2400);
  };

  return (
    <div className="space-y-5 border-t border-brass/60 pt-5">
      <div className="flex flex-wrap items-center gap-6">
        {solved && (
          <PassportStamp
            stamp={{
              code: answer.code,
              name: answer.name,
              firstVisitedAt: `${state.date}T12:00:00Z`,
              visitCount: 1,
            }}
            label="Charted"
            tone="charted"
            footnote={`${state.cluesUsed} ${state.cluesUsed === 1 ? "clue" : "clues"}`}
          />
        )}
        <div className="min-w-0 flex-1 space-y-2">
          <h2 className="font-display text-2xl font-semibold leading-tight text-ink [text-wrap:balance]">
            {solved
              ? `${answer.name}, in ${state.cluesUsed} ${state.cluesUsed === 1 ? "clue" : "clues"}`
              : "Lost at sea"}
          </h2>
          {!solved && (
            <p className="text-ink/80">
              Today&apos;s country was <strong className="font-semibold">{answer.name}</strong>.
            </p>
          )}
          <p className="font-mono text-[0.68rem] uppercase tracking-label text-ink/70">
            {streak > 0 ? `Streak ${streak} ${streak === 1 ? "day" : "days"} · ` : ""}
            {until ? `Next country in ${until}` : "A new country is open"}
          </p>
          {!until && (
            <Button size="sm" variant="secondary" onClick={onNewDay}>
              Open today&apos;s puzzle
            </Button>
          )}
        </div>
      </div>

      {solved && ready && !signedIn && (
        <p className="border-l-2 border-brass pl-3 text-sm text-ink/75">
          This stamp is saved on this device only.{" "}
          <Link
            href="/sign-in?redirect_url=%2Flog"
            className="font-medium text-brass-ink underline decoration-brass/50 underline-offset-2"
          >
            Sign in to keep it
          </Link>{" "}
          on your passport, wherever you play.
        </p>
      )}

      <div>
        <pre className="whitespace-pre-wrap break-words bg-ink/[0.05] px-4 py-3 font-mono text-[0.72rem] leading-relaxed text-ink/85">
          {text}
        </pre>
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
          <Button variant="secondary" onClick={copy} aria-live="polite">
            {copied === "done" ? "Copied" : copied === "failed" ? "Select the text to copy" : "Copy result"}
          </Button>
          <Link
            href={`/countries/${answer.code}`}
            className="font-mono text-[0.68rem] uppercase tracking-label text-ink/70 underline decoration-brass/50 transition hover:text-brass-ink"
          >
            Read about {answer.name}
          </Link>
          {solved && (
            <Link
              href="/passport"
              className="font-mono text-[0.68rem] uppercase tracking-label text-ink/70 underline decoration-brass/50 transition hover:text-brass-ink"
            >
              See your passport
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
