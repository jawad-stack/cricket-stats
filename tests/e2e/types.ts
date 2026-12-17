export type {
  AggregationMode,
  AggregationResult,
  AggregationSummary,
  AnalyzeResponse,
  BowlingArm,
  BowlingStyle,
  DatasetMetadata,
  DatasetSource,
  DeliveryDocument,
  HealthResponse,
  MatchPhase,
  PhaseBreakdownRow,
  PipelineStage,
  QueryTrace,
  ResolvedEntities,
  TraceStep,
} from "../../src/types/cricket";

export type FeatureId = "F1" | "F2" | "F3" | "F4" | "F5" | "F6" | "F7" | "F8";
export type TierNumber = 1 | 2 | 3 | 4;
export type TransportMode = "http" | "in-process";

export interface TestContext {
  baseUrl: string;
  projectRoot: string;
  canLaunchServer: boolean;
  browserPath: string | null;
  transport: TransportMode;
}

export interface E2ETestCase {
  id: string;
  tier: TierNumber;
  feature: FeatureId | "CROSS";
  name: string;
  run: (ctx: TestContext) => Promise<void>;
}

export interface TestResultRecord {
  id: string;
  tier: TierNumber;
  feature: FeatureId | "CROSS";
  name: string;
  passed: boolean;
  skipped?: boolean;
  skipReason?: string;
  durationMs: number;
  error?: string;
}
