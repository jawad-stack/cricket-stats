import type { Metadata } from "next";
import { site } from "./site";

export function ogMeta(
  path: string,
  title: string,
  description: string,
  options?: {
    hasOwnOgImage?: boolean;
    type?: "website" | "article";
  }
): Pick<Metadata, "alternates" | "openGraph" | "twitter"> {
  const imageUrl = options?.hasOwnOgImage
    ? path === "/"
      ? "/opengraph-image"
      : `${path.replace(/\/+$/, "")}/opengraph-image`
    : "/opengraph-image";

  return {
    alternates: { canonical: path },
    openGraph: {
      url: path,
      title,
      description: description.slice(0, 155),
      siteName: site.name,
      type: options?.type ?? "website",
      images: [{ url: imageUrl, width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: description.slice(0, 155),
      images: [imageUrl],
    },
  };
}
