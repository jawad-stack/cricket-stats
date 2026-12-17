import { tool } from "@langchain/core/tools";
import type { Db } from "@/lib/db";
import { z } from "zod";
import {
  aggregateBatterProfile,
  aggregateBowlerProfile,
  aggregateLeaderboard,
  aggregateMatchup,
} from "@/lib/aggregations";
import type { AggregationResult } from "@/types/cricket";

export const BatterProfileSchema = z.object({
  batter: z.string().min(1).describe("Canonical batter name (e.g., 'Babar Azam')"),
  bowlerArm: z
    .enum(["left", "right"])
    .optional()
    .describe("Filter by bowling arm: 'left' or 'right'"),
  bowlerStyle: z
    .enum(["pace", "spin"])
    .optional()
    .describe("Filter by bowling style: 'pace' or 'spin'"),
  phase: z
    .enum(["powerplay", "middle", "death"])
    .optional()
    .describe("Filter by match phase: 'powerplay', 'middle', or 'death'"),
  competition: z
    .string()
    .optional()
    .describe("Optional tournament/league filter such as 'IPL' or 'PSL'"),
  format: z
    .enum(["T20", "ODI", "Test"])
    .optional()
    .describe("Filter by cricket format: 'T20', 'ODI', or 'Test'"),
  venue: z
    .string()
    .optional()
    .describe("Optional venue name filter"),
  dateFrom: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .describe("Optional inclusive start date (YYYY-MM-DD)"),
  dateTo: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .describe("Optional inclusive end date (YYYY-MM-DD)"),
});

export const MatchupSchema = z.object({
  batter: z.string().min(1).describe("Canonical batter name"),
  bowler: z.string().min(1).describe("Canonical bowler name"),
  phase: z
    .enum(["powerplay", "middle", "death"])
    .optional()
    .describe("Optional match phase filter"),
  competition: z
    .string()
    .optional()
    .describe("Optional tournament/league filter such as 'IPL' or 'PSL'"),
  format: z
    .enum(["T20", "ODI", "Test"])
    .optional()
    .describe("Optional format filter"),
  dateFrom: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .describe("Optional inclusive start date (YYYY-MM-DD)"),
  dateTo: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .describe("Optional inclusive end date (YYYY-MM-DD)"),
});

export const BowlerProfileSchema = z.object({
  bowler: z.string().min(1).describe("Canonical bowler name (e.g., 'Jasprit Bumrah')"),
  phase: z
    .enum(["powerplay", "middle", "death"])
    .optional()
    .describe("Filter by match phase: 'powerplay', 'middle', or 'death'"),
  competition: z
    .string()
    .optional()
    .describe("Optional tournament/league filter such as 'IPL' or 'PSL'"),
  format: z
    .enum(["T20", "ODI", "Test"])
    .optional()
    .describe("Filter by format: 'T20', 'ODI', or 'Test'"),
  venue: z
    .string()
    .optional()
    .describe("Optional venue name filter"),
  dateFrom: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .describe("Optional inclusive start date (YYYY-MM-DD)"),
  dateTo: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .describe("Optional inclusive end date (YYYY-MM-DD)"),
});

export const LeaderboardSchema = z.object({
  role: z
    .enum(["batter", "bowler"])
    .describe("Rank batters or bowlers"),
  metric: z
    .enum([
      "average",
      "strike_rate",
      "runs",
      "wickets",
      "economy",
      "dot_ball_pct",
      "sixes",
      "fours",
    ])
    .describe("Metric to rank players by"),
  sortOrder: z
    .enum(["desc", "asc"])
    .optional()
    .describe("Sort direction: 'desc' or 'asc'"),
  minMatches: z
    .number()
    .int()
    .min(1)
    .optional()
    .describe("Minimum distinct matches played"),
  minBalls: z
    .number()
    .int()
    .min(1)
    .optional()
    .describe("Minimum balls faced (batter) or legal balls bowled (bowler)"),
  limit: z
    .number()
    .int()
    .min(1)
    .max(25)
    .optional()
    .describe("Number of top players to return (default 10)"),
  bowlerArm: z.enum(["left", "right"]).optional(),
  bowlerStyle: z.enum(["pace", "spin"]).optional(),
  phase: z.enum(["powerplay", "middle", "death"]).optional(),
  competition: z.string().optional(),
  format: z.enum(["T20", "ODI", "Test"]).optional(),
  venue: z.string().optional(),
  dateFrom: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  dateTo: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export function createTacticalTools(db?: Db) {
  const getBatterTacticalProfile = tool(
    async (input): Promise<string> => {
      const parsed = BatterProfileSchema.parse(input);
      const result = await aggregateBatterProfile(parsed, db);
      return JSON.stringify(result);
    },
    {
      name: "get_batter_tactical_profile",
      description:
        "Compute deterministic batting metrics (runs, balls faced, dismissals, strike rate, average, dot ball %, boundary %, and phase breakdown) for a batter against optional bowler arm (left/right), style (pace/spin), phase, format, or venue.",
      schema: BatterProfileSchema,
    }
  );

  const getMatchupStats = tool(
    async (input): Promise<string> => {
      const parsed = MatchupSchema.parse(input);
      const result = await aggregateMatchup(parsed, db);
      return JSON.stringify(result);
    },
    {
      name: "get_matchup_stats",
      description:
        "Compute deterministic head-to-head matchup metrics between a specific batter and a specific bowler, including runs, balls faced, batter dismissals, bowler wickets (excluding run-outs), economy, and phase breakdown.",
      schema: MatchupSchema,
    }
  );

  const getBowlerTacticalProfile = tool(
    async (input): Promise<string> => {
      const parsed = BowlerProfileSchema.parse(input);
      const result = await aggregateBowlerProfile(parsed, db);
      return JSON.stringify(result);
    },
    {
      name: "get_bowler_tactical_profile",
      description:
        "Compute deterministic bowling metrics (overs, legal balls, runs conceded, wickets excluding run-outs, economy, bowling average, bowling strike rate, dot ball %, wides/noballs, and phase breakdown) for a bowler.",
      schema: BowlerProfileSchema,
    }
  );

  const getTacticalLeaderboard = tool(
    async (input): Promise<string> => {
      const parsed = LeaderboardSchema.parse(input);
      const result = await aggregateLeaderboard(parsed, db);
      return JSON.stringify(result);
    },
    {
      name: "get_tactical_leaderboard",
      description:
        "Compute deterministic dataset-wide ranked leaderboards for batters or bowlers by average, strike rate, runs, wickets, economy, dot ball %, sixes, or fours with optional minMatches, minBalls, phase, format, bowling style/arm, venue, and date filters.",
      schema: LeaderboardSchema,
    }
  );

  return {
    getBatterTacticalProfile,
    getMatchupStats,
    getBowlerTacticalProfile,
    getTacticalLeaderboard,
    all: [
      getBatterTacticalProfile,
      getMatchupStats,
      getBowlerTacticalProfile,
      getTacticalLeaderboard,
    ],
  };
}

export async function runValidatedTool(
  toolName: string,
  args: Record<string, unknown>,
  db?: Db
): Promise<AggregationResult> {
  const tools = createTacticalTools(db);
  if (toolName === "get_batter_tactical_profile") {
    const raw = await tools.getBatterTacticalProfile.invoke(
      BatterProfileSchema.parse(args)
    );
    return JSON.parse(raw) as AggregationResult;
  }
  if (toolName === "get_matchup_stats") {
    const raw = await tools.getMatchupStats.invoke(MatchupSchema.parse(args));
    return JSON.parse(raw) as AggregationResult;
  }
  if (toolName === "get_bowler_tactical_profile") {
    const raw = await tools.getBowlerTacticalProfile.invoke(
      BowlerProfileSchema.parse(args)
    );
    return JSON.parse(raw) as AggregationResult;
  }
  if (toolName === "get_tactical_leaderboard") {
    const raw = await tools.getTacticalLeaderboard.invoke(
      LeaderboardSchema.parse(args)
    );
    return JSON.parse(raw) as AggregationResult;
  }
  throw new Error(`Unsupported tactical tool: ${toolName}`);
}
