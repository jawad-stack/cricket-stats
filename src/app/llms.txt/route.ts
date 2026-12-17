import { site } from "@/lib/site";

export const dynamic = "force-static";

export function GET() {
  const body = `# ${site.name}

> ${site.description}

${site.name} answers IPL and PSL cricket questions with exact ball-by-ball statistics: batter vs bowler head-to-heads, performance against pace or spin and left- or right-arm bowling, phase splits (powerplay 1-6, middle 7-15, death 16-20) and qualified leaderboards. All numbers are calculated in PostgreSQL from Cricsheet ball-by-ball data; no AI model produces or changes any number. Data up to ${site.dataThrough}.

## Key pages
- [Methodology](${site.url}/methodology): data source, scoring rules, guardrails
- [IPL hub](${site.url}/ipl): IPL players, matchups and leaderboards
- [PSL hub](${site.url}/psl): PSL players, matchups and leaderboards
- [IPL leaderboards](${site.url}/ipl/leaderboards)
- [PSL leaderboards](${site.url}/psl/leaderboards)
- [Insights](${site.url}/insights): data stories
- [About](${site.url}/about)

## URL patterns
- Batter vs bowler: ${site.url}/{league}/matchups/{batter-slug}-vs-{bowler-slug}
- Player: ${site.url}/{league}/players/{player-slug}
- Player vs bowling type: ${site.url}/{league}/players/{player-slug}/vs/{left-arm-pace|right-arm-pace|left-arm-spin|right-arm-spin}
- Leaderboard: ${site.url}/{league}/leaderboards/{type}
`;

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
