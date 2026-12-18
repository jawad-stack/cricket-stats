import { SiteNavClient } from "@/components/SiteNavClient";
import { site } from "@/lib/site";

export function SiteHeader({ dataThrough }: { dataThrough?: string }) {
  const updatedThrough = dataThrough || site.dataThrough;

  return (
    <SiteNavClient
      siteName={site.name}
      tagline={site.tagline}
      matchCount={site.matchCount}
      deliveryCount={site.deliveryCount}
      updatedThrough={updatedThrough}
    />
  );
}
