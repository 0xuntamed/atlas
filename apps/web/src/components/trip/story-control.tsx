"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import type { TripStoryStateDTO } from "@atlas/types";
import { usePublishStory, useSignStory, useUnpublishStory } from "@/lib/hooks";
import { Button, Note, Plate } from "@/components/ui/primitives";

/**
 * "Share as story" on a completed trip: a switch that publishes a public,
 * read-only page, the link with a Copy button, and an optional signature.
 * Turning it off takes the page down and kills the link.
 */
export function StoryControl({
  tripId,
  story,
}: {
  tripId: string;
  story: TripStoryStateDTO | null;
}) {
  const publish = usePublishStory(tripId);
  const unpublish = useUnpublishStory(tripId);
  const sign = useSignStory(tripId);
  const busy = publish.isPending || unpublish.isPending;
  const on = Boolean(story);

  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const url = story ? `${origin}/s/${story.slug}` : "";

  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied("yes");
    } catch {
      setCopied("no");
    }
    setTimeout(() => setCopied(null), 2400);
  };

  const [byline, setByline] = useState(story?.byline ?? "");
  useEffect(() => setByline(story?.byline ?? ""), [story?.byline]);
  const bylineChanged = byline.trim() !== (story?.byline ?? "");

  const toggle = () => {
    if (!on) return publish.mutate(undefined);
    if (confirm("Take this story down? Its link will stop working. Sharing it again makes a new link.")) {
      unpublish.mutate(undefined);
    }
  };

  const error = publish.error ?? unpublish.error ?? sign.error;

  return (
    <Plate className="!p-5 sm:!p-6">
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold tracking-[0.02em] text-ink">
            Share as a story
          </h2>
          <p className="mt-1 text-sm text-ink/70">
            {on
              ? "Anyone with the link can read it: the route, the days and the places. Spending and notes stay private."
              : "A public page with the route, the days and the places, for anyone you send it to. Spending and notes stay private."}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Share this trip as a story"
          disabled={busy}
          onClick={toggle}
          className="group relative grid h-11 w-14 shrink-0 place-items-center disabled:opacity-50"
        >
          <span
            aria-hidden
            className={clsx(
              "relative h-6 w-11 border transition-colors group-focus-visible:outline group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-brass-ink",
              on ? "border-brass-ink bg-brass-ink" : "border-ink/30 bg-ink/10",
            )}
          >
            <span
              className={clsx(
                "absolute top-[3px] h-4 w-4 bg-parchment shadow-[0_1px_2px_rgba(18,16,14,0.3)] transition-transform duration-200",
                on ? "translate-x-[23px]" : "translate-x-[3px]",
              )}
            />
          </span>
        </button>
      </div>

      {story && (
        <div className="mt-5 space-y-5 border-t border-ink/15 pt-5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <a
              href={url}
              target="_blank"
              rel="noopener"
              className="min-w-0 break-all font-mono text-sm text-brass-ink underline decoration-brass/50 underline-offset-2"
            >
              {url}
            </a>
            <Button size="sm" onClick={copy} aria-live="polite">
              {copied === "yes" ? "Copied" : copied === "no" ? "Select the link to copy" : "Copy link"}
            </Button>
          </div>

          <form
            className="flex items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (bylineChanged) sign.mutate(byline.trim() || null);
            }}
          >
            <label className="block min-w-0 flex-1">
              <span className="block font-mono text-[0.68rem] font-medium uppercase tracking-label text-ink/70">
                Signed by
              </span>
              <input
                className="field"
                maxLength={60}
                placeholder="Leave blank to stay anonymous"
                value={byline}
                onChange={(e) => setByline(e.target.value)}
              />
            </label>
            <Button type="submit" size="sm" disabled={!bylineChanged || sign.isPending}>
              {sign.isPending ? "Saving…" : "Save"}
            </Button>
          </form>
        </div>
      )}

      {error && (
        <Note tone="error" className="mt-4">
          {error.message}
        </Note>
      )}
    </Plate>
  );
}
