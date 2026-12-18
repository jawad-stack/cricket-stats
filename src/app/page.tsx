import type { Metadata } from "next";
import { HomeStudio } from "@/components/HomeStudio";
import { JsonLd } from "@/components/JsonLd";
import { ogMeta } from "@/lib/og-meta";
import { ownerSchema, personSchema, webAppSchema, websiteSchema } from "@/lib/schema";
import { site } from "@/lib/site";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}): Promise<Metadata> {
  const { q } = await searchParams;
  const homeTitle = `IPL & PSL Matchup Stats | ${site.name}`;
  return {
    title: { absolute: homeTitle },
    description: site.description.slice(0, 155),
    ...ogMeta("/", homeTitle, site.description, { hasOwnOgImage: true }),
    ...(q ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  return (
    <>
      <JsonLd data={[websiteSchema, ownerSchema, personSchema, webAppSchema]} />
      <HomeStudio initialQuery={typeof q === "string" ? q : ""} />
    </>
  );
}
