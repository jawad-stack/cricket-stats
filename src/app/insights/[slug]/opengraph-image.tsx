import { getInsightStory } from "@/lib/insights";
import { ogCard, ogContentType, ogSize } from "@/lib/og";
import { site } from "@/lib/site";

export const size = ogSize;
export const contentType = ogContentType;
export const revalidate = 86400;

export default async function InsightOgImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const story = await getInsightStory(slug);

  return ogCard({
    kicker: story ? `${story.league} · ${story.category}` : "Cricket Insights",
    title: story?.shortOgTitle ?? story?.title ?? site.name,
    stats: [
      ...(story?.heroStat ? [story.heroStat] : []),
      ...(story?.secondStat ? [story.secondStat] : []),
    ],
    footer: `Ball-by-ball data from Cricsheet · Data up to ${story?.dateModified ?? site.dataThrough}`,
  });
}
