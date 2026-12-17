export type BowlingArm = "left" | "right" | "unknown";
export type BowlingStyle = "pace" | "spin" | "unknown";
export type MatchPhase = "powerplay" | "middle" | "death";
export type DatasetSource = "Sample Seed Dataset" | "Cricsheet Match Data" | "Uninitialized";

export interface DeliveryDocument {
  match_id: string;
  competition?: string;
  format: string;
  raw_format?: string;
  date: string;
  venue: string;
  team_batting: string;
  team_bowling: string;
  innings: number;
  over: number;
  ball: number;
  phase: MatchPhase;
  batter: string;
  bowler: string;
  non_striker: string;
  bowler_arm: BowlingArm;
  bowler_style: BowlingStyle;
  runs_batter: number;
  runs_extras: number;
  runs_total: number;
  runs_bowler: number;
  extras_type?: string;
  wides: number;
  noballs: number;
  byes: number;
  legbyes: number;
  is_batter_ball: boolean;
  is_bowler_ball: boolean;
  is_wicket: boolean;
  player_dismissed: string | null;
  wicket_kind: string | null;
  is_bowler_wicket: boolean;
  is_four: boolean;
  is_six: boolean;
}

export interface DatasetMetadata {
  _id?: string;
  key: "dataset_info";
  source: DatasetSource;
  matchCount: number;
  deliveryCount: number;
  formats: string[];
  ingestedAt: string;
}

export interface PhaseBreakdownRow {
  phase: MatchPhase;
  runs: number;
  balls: number;
  dismissals: number;
  strikeRate: number;
  average: number | null;
  economy: number;
  fours: number;
  sixes: number;
  dotBallPct: number;
}

export interface AggregationSummary {
  runs: number;
  ballsFaced: number;
  legalBowlerBalls: number;
  overs: string;
  dismissals: number;
  bowlerWickets: number;
  battingStrikeRate: number;
  battingAverage: number | null;
  bowlingEconomy: number;
  bowlingAverage: number | null;
  bowlingStrikeRate: number | null;
  fours: number;
  sixes: number;
  dotBalls: number;
  dotBallPct: number;
  boundaryPct: number;
  wides: number;
  noballs: number;
  totalDeliveries: number;
}

export type AggregationMode =
  | "batter_profile"
  | "matchup"
  | "bowler_profile"
  | "leaderboard";

export type LeaderboardMetric =
  | "average"
  | "strike_rate"
  | "runs"
  | "wickets"
  | "economy"
  | "dot_ball_pct"
  | "sixes"
  | "fours";

export interface LeaderboardEntry {
  rank: number;
  player: string;
  matches: number;
  runs: number;
  balls: number;
  overs: string;
  dismissals: number;
  strikeRate: number;
  average: number | null;
  economy: number;
  fours: number;
  sixes: number;
  dotBallPct: number;
}

export interface LeaderboardMeta {
  role: "batter" | "bowler";
  metric: LeaderboardMetric;
  sortOrder: "desc" | "asc";
  minMatches?: number;
  minBalls?: number;
  limit: number;
}

export interface AggregationResult {
  mode: AggregationMode;
  subject: {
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
  };
  matchFilter: Record<string, unknown>;
  summary: AggregationSummary;
  phaseBreakdown: PhaseBreakdownRow[];
  leaderboard?: LeaderboardEntry[];
  leaderboardMeta?: LeaderboardMeta;
  isSmallSample: boolean;
}

export type PipelineStage =
  | "classify_intent"
  | "resolve_entities"
  | "execute_aggregation"
  | "synthesize_brief";

export interface TraceStep {
  stage: PipelineStage;
  label: string;
  status: "completed" | "skipped" | "failed";
  latencyMs: number;
  detail: string;
}

export interface ResolvedEntities {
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

export interface QueryTrace {
  resolvedEntities: ResolvedEntities;
  toolName: string;
  matchFilter: Record<string, unknown>;
  latencyMs: number;
  rawMetrics: AggregationResult | null;
  steps: TraceStep[];
  llmMode: "gemini" | "deterministic-fallback";
  fallbackReason?: string;
}

export interface AnalyzeResponse {
  ok: boolean;
  status: "success" | "out_of_scope" | "entity_not_found" | "no_data" | "error";
  query: string;
  brief: string;
  message?: string;
  canonicalPath?: string;
  datasetSource: DatasetSource;
  data: AggregationResult | null;
  queryTrace: QueryTrace;
  error?: string;
}

export interface NeonFunctionStatus {
  ok: boolean;
  status: "connected" | "unavailable";
  url: string;
  branch: string | null;
  latencyMs: number;
  deliveryCount?: number;
  error?: string;
}

export interface HealthResponse {
  ok: boolean;
  status: "connected" | "disconnected";
  dbName: string;
  deliveryCount: number;
  matchCount: number;
  datasetSource: DatasetSource;
  formats: string[];
  ingestedAt: string | null;
  gemini?: boolean;
  neonFunction?: NeonFunctionStatus;
  error?: string;
}
