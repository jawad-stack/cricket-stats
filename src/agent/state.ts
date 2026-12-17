import { Annotation } from "@langchain/langgraph";
import type {
  AggregationResult,
  AnalyzeResponse,
  LeaderboardMetric,
  MatchPhase,
  ResolvedEntities,
  TraceStep,
} from "@/types/cricket";

export type QueryIntent =
  | "batter_profile"
  | "matchup"
  | "bowler_profile"
  | "leaderboard"
  | "out_of_scope";

export interface RawExtractedEntities {
  batter?: string;
  bowler?: string;
  bowlerArm?: "left" | "right";
  bowlerStyle?: "pace" | "spin";
  phase?: MatchPhase;
  competition?: string;
  format?: string;
  venue?: string;
  dateFrom?: string;
  dateTo?: string;
  leaderboardRole?: "batter" | "bowler";
  metric?: LeaderboardMetric;
  sortOrder?: "desc" | "asc";
  minMatches?: number;
  minBalls?: number;
  limit?: number;
}

export const TacticalGraphState = Annotation.Root({
  query: Annotation<string>(),
  intent: Annotation<QueryIntent>({
    reducer: (_prev, next) => next,
    default: () => "out_of_scope",
  }),
  rawEntities: Annotation<RawExtractedEntities>({
    reducer: (_prev, next) => next,
    default: () => ({}),
  }),
  resolvedEntities: Annotation<ResolvedEntities>({
    reducer: (_prev, next) => next,
    default: () => ({}),
  }),
  toolName: Annotation<string>({
    reducer: (_prev, next) => next,
    default: () => "none",
  }),
  matchFilter: Annotation<Record<string, unknown>>({
    reducer: (_prev, next) => next,
    default: () => ({}),
  }),
  aggregationResult: Annotation<AggregationResult | null>({
    reducer: (_prev, next) => next,
    default: () => null,
  }),
  brief: Annotation<string>({
    reducer: (_prev, next) => next,
    default: () => "",
  }),
  status: Annotation<AnalyzeResponse["status"]>({
    reducer: (_prev, next) => next,
    default: () => "success",
  }),
  error: Annotation<string | undefined>({
    reducer: (_prev, next) => next,
    default: () => undefined,
  }),
  steps: Annotation<TraceStep[]>({
    reducer: (prev, next) => [...prev, ...next],
    default: () => [],
  }),
  llmMode: Annotation<"gemini" | "deterministic-fallback">({
    reducer: (_prev, next) => next,
    default: () => "deterministic-fallback",
  }),
  fallbackReason: Annotation<string | undefined>({
    reducer: (_prev, next) => next,
    default: () => undefined,
  }),
});

export type TacticalState = typeof TacticalGraphState.State;
