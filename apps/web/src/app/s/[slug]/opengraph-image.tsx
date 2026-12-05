import { ImageResponse } from "next/og";
import { getStory, storyFacts } from "@/lib/story";
import { storyChart, storyChartSvg } from "@/lib/story-chart";

export const alt = "A trip's route drawn on the ATLAS night chart";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const W = size.width;
const H = size.height;

/**
 * The link preview for a shared story: its route on the night chart, the
 * title over it, and nothing a chat would need to fetch from elsewhere.
 */
export default async function StoryImage({ params }: { params: Promise<{ slug: string }> }) {
  const story = await getStory((await params).slug);

  if (!story) {
    return new ImageResponse(
      (
        <div
          style={{
            width: W,
            height: H,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#081521",
            color: "#f6f3ec",
            fontSize: 64,
            fontWeight: 700,
            letterSpacing: 18,
          }}
        >
          ATLAS
        </div>
      ),
      size,
    );
  }

  const facts = storyFacts(story);
  // Keep the route clear of the title panel across the bottom.
  const chart = storyChart(facts.located, story.countryCode, W, H, 0.4);
  const src = `data:image/svg+xml;base64,${Buffer.from(storyChartSvg(chart, 1.6)).toString("base64")}`;
  const title = story.title.length > 70 ? `${story.title.slice(0, 68)}…` : story.title;

  return new ImageResponse(
    (
      <div style={{ width: W, height: H, display: "flex", position: "relative", background: "#081521" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- rendered to PNG, not a page */}
        <img src={src} width={W} height={H} alt="" style={{ position: "absolute", top: 0, left: 0 }} />
        <div
          style={{
            position: "absolute",
            top: 44,
            left: 64,
            display: "flex",
            color: "#f6f3ec",
            fontSize: 26,
            fontWeight: 700,
            letterSpacing: 10,
          }}
        >
          ATLAS
        </div>
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            display: "flex",
            flexDirection: "column",
            padding: "120px 64px 52px",
            background:
              "linear-gradient(to top, rgba(8,21,33,0.96) 0%, rgba(8,21,33,0.86) 55%, rgba(8,21,33,0) 100%)",
          }}
        >
          <div style={{ display: "flex", fontSize: 22, letterSpacing: 5, color: "#d8b25a", textTransform: "uppercase" }}>
            {[story.countryName, facts.line].filter(Boolean).join(" · ")}
          </div>
          <div style={{ display: "flex", fontSize: 66, fontWeight: 700, lineHeight: 1.08, color: "#f6f3ec", marginTop: 14, maxWidth: 1060 }}>
            {title}
          </div>
          <div style={{ display: "flex", fontSize: 22, letterSpacing: 4, color: "rgba(246,243,236,0.72)", marginTop: 18, textTransform: "uppercase" }}>
            {story.byline ? `Charted by ${story.byline}` : "Charted with ATLAS"}
          </div>
        </div>
      </div>
    ),
    size,
  );
}
