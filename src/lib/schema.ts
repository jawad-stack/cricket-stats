import { site } from "./site";

export const websiteSchema = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${site.url}/#website`,
  name: site.name,
  url: site.url,
  description: site.description,
  publisher: { "@id": `${site.url}/#owner` },
};

export const ownerSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${site.url}/#owner`,
  name: site.owner.name,
  url: `${site.url}/about`,
  sameAs: [...site.sameAs],
};

export const webAppSchema = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: site.name,
  url: site.url,
  applicationCategory: "SportsApplication",
  operatingSystem: "Web",
  description: site.description,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  publisher: { "@id": `${site.url}/#owner` },
};

export const datasetSchema = {
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: "IPL & PSL ball-by-ball matchup statistics",
  description:
    "Aggregated batting and bowling matchup statistics for the IPL and PSL, calculated from ball-by-ball Cricsheet data using standard T20 scoring rules.",
  url: `${site.url}/methodology`,
  creator: { "@id": `${site.url}/#owner` },
  isBasedOn: site.dataSource.url,
  license: "https://cricsheet.org/downloads/",
  temporalCoverage: site.temporalCoverage,
  variableMeasured: [
    "runs",
    "balls faced",
    "dismissals",
    "strike rate",
    "batting average",
    "economy",
    "dot-ball %",
    "boundary %",
  ],
};

export const breadcrumbSchema = (items: { name: string; path: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map((x, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: x.name,
    item: `${site.url}${x.path}`,
  })),
});

export const faqSchema = (items: { q: string; a: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: items.map((i) => ({
    "@type": "Question",
    name: i.q,
    acceptedAnswer: { "@type": "Answer", text: i.a },
  })),
});

export const articleSchema = (opts: {
  title: string;
  description: string;
  path: string;
  datePublished: string;
  dateModified: string;
}) => ({
  "@context": "https://schema.org",
  "@type": "Article",
  headline: opts.title,
  description: opts.description,
  url: `${site.url}${opts.path}`,
  datePublished: opts.datePublished,
  dateModified: opts.dateModified,
  author: { "@id": `${site.url}/#owner` },
  publisher: { "@id": `${site.url}/#owner` },
});
