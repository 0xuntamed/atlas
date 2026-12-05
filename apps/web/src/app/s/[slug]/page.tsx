import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getStory, storyFacts } from "@/lib/story";
import { storyChart } from "@/lib/story-chart";
import { PassportStamp } from "@/components/passport-stamp";
import { ButtonLink, PageHeader, Plate } from "@/components/ui/primitives";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const story = await getStory((await params).slug);
  if (!story) return { title: "Story not found · ATLAS", robots: { index: false } };
  const { places, days } = storyFacts(story);
  const title = `${story.title} · an ATLAS story`;
  const description = [
    `${days > 0 ? `${days} ${days === 1 ? "day" : "days"} in` : "A trip to"} ${story.countryName}`,
    story.byline && `charted by ${story.byline}`,
  ]
    .filter(Boolean)
    .join(", ")
    .concat(places.length ? `: ${places.slice(0, 4).map((p) => p.name).join(", ")}${places.length > 4 ? "…" : ""}` : ".");
  return {
    title,
    description,
    // Shared by link, not listed: keep stories out of search results.
    robots: { index: false, follow: false },
    openGraph: { title, description, type: "article" },
    twitter: { card: "summary_large_image", title, description },
  };
}

const dayDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  });

/**
 * A shared trip: the route on the night chart, the days and their places, and
 * the stamp at the end. Rendered on the server so it reads at once on a phone
 * and link previews see it. Nothing private reaches this page; the API sends a
 * trimmed copy.
 */
export default async function StoryPage({ params }: Props) {
  const story = await getStory((await params).slug);
  if (!story) notFound();

  const facts = storyFacts(story);
  const chart = storyChart(facts.located, story.countryCode, 720, 400);
  const first = chart.stops[0];

  return (
    <article className="mx-auto max-w-2xl space-y-10">
      <PageHeader
        corner="A story · charted with ATLAS"
        title={story.title}
        marginalia={[story.countryName, facts.line].filter(Boolean).join(" · ")}
      />

      <Plate tone="chart" padded={false} className="overflow-hidden">
        <svg
          viewBox={`0 0 ${chart.width} ${chart.height}`}
          role="img"
          aria-label={
            facts.located.length > 1
              ? `The route through ${facts.located.length} places in ${story.countryName}`
              : `A chart of ${story.countryName}`
          }
          className="block h-auto w-full"
        >
          <rect width="100%" height="100%" fill="#081521" />
          {chart.graticule.map((d) => (
            <path key={d} d={d} stroke="#5fb0c4" strokeOpacity={0.14} />
          ))}
          {chart.land.map((l, i) => (
            <path
              key={i}
              d={l.d}
              fill={l.home ? "#173d50" : "#0f2433"}
              stroke="#5fb0c4"
              strokeOpacity={l.home ? 0.55 : 0.25}
              strokeLinejoin="round"
            />
          ))}
          {chart.route && (
            <path
              d={chart.route}
              fill="none"
              stroke="#ff5a8a"
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}
          {chart.stops.map((s, i) => (
            <circle
              key={i}
              cx={s.x}
              cy={s.y}
              r={i ? 3.5 : 6}
              fill={i ? "#f6f3ec" : "#d8b25a"}
              stroke="#081521"
              strokeWidth={1.5}
            >
              <title>{s.name}</title>
            </circle>
          ))}
          {first && (
            <text
              x={first.x + (first.x > chart.width * 0.7 ? -12 : 12)}
              y={first.y + 5}
              textAnchor={first.x > chart.width * 0.7 ? "end" : "start"}
              fill="#f6f3ec"
              stroke="#081521"
              strokeWidth={4}
              paintOrder="stroke"
              className="font-mono text-[15px] uppercase tracking-[0.08em]"
            >
              {first.name}
            </text>
          )}
        </svg>
      </Plate>

      {story.days.length > 0 && (
        <ol className="border-t border-ink/15">
          {story.days.map((day, i) => {
            const ordinal = `Day ${String(i + 1).padStart(2, "0")}`;
            const heading = day.title && !/^day \d+$/i.test(day.title.trim()) ? day.title : null;
            return (
              <li
                key={i}
                className="grid gap-x-6 gap-y-1 border-b border-ink/15 py-4 sm:grid-cols-[7rem_1fr]"
              >
                <div className="flex items-baseline gap-3 sm:block">
                  <p className="font-mono text-[0.68rem] font-medium uppercase tracking-label text-brass-ink">
                    {ordinal}
                  </p>
                  {day.date && (
                    <p className="font-mono text-[0.62rem] uppercase tracking-label text-ink/60 sm:mt-1">
                      {dayDate(day.date)}
                    </p>
                  )}
                </div>
                <div>
                  {heading && <p className="font-medium text-ink">{heading}</p>}
                  {day.places.length > 0 ? (
                    <p className="text-ink/85">{day.places.map((p) => p.name).join(" · ")}</p>
                  ) : (
                    !heading && <p className="text-ink/60">A day off the map.</p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <footer className="flex flex-wrap items-center gap-x-8 gap-y-4">
        <PassportStamp
          stamp={{
            code: story.countryCode,
            name: story.countryName,
            firstVisitedAt: null,
            visitCount: 1,
          }}
          footnote={facts.stampDate}
        />
        <div className="space-y-1">
          <p className="font-display text-xl font-semibold text-ink">Trip complete. Stamp earned.</p>
          {story.byline && (
            <p className="font-mono text-[0.68rem] uppercase tracking-label text-ink/70">
              Charted by {story.byline}
            </p>
          )}
        </div>
      </footer>

      <aside className="space-y-4 border-t border-brass/60 pt-6">
        <p className="text-ink/80">
          Charted with ATLAS. Guess today&apos;s hidden country in six clues, or start a map of your own.
        </p>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/log" variant="primary" cartouche>
            Play today&apos;s Log
          </ButtonLink>
          <ButtonLink href="/atlas">Start your atlas</ButtonLink>
        </div>
      </aside>
    </article>
  );
}
