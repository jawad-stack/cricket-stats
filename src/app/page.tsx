import type { Metadata } from "next";
import { HomeStudio } from "@/components/HomeStudio";
import { JsonLd } from "@/components/JsonLd";
import { ownerSchema, webAppSchema, websiteSchema } from "@/lib/schema";
import { site } from "@/lib/site";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}): Promise<Metadata> {
  const { q } = await searchParams;
  return {
    alternates: { canonical: "/" },
    ...(q ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      url: "/",
      title: `${site.name} | IPL & PSL Matchup Analytics`,
      description: site.description,
    },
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
      <JsonLd data={[websiteSchema, ownerSchema, webAppSchema]} />
      <HomeStudio initialQuery={typeof q === "string" ? q : ""} />
    </>
  );
}
