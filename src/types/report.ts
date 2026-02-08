/**
 * Supported Big-O complexity strings returned by the analyzer.
 */
export type BigOString =
  | "O(1)"
  | "O(log n)"
  | "O(n)"
  | "O(n log n)"
  | "O(n^2)"
  | "O(n^3)"
  | "O(n^k)"
  | "unknown";

/**
 * Sub-report for a single mode (best or worst).
 */
export interface ModeResultItem {
  complexity: BigOString;
  confidence: number;
  basis: string[];
}

/**
 * Details attached to the report (structure summary, counts, etc.).
 */
export interface ReportDetails {
  sizeSymbol: string | null;
  loopSummary: { count: number; maxNestDepth: number; boundKinds: string[] };
  recursionSummary: { patterns: string[]; count: number };
  callsUnknown: string[];
  analyzedNodes: number;
  modeResult?: { best: ModeResultItem; worst: ModeResultItem };
  /** Present when options.debug is true: raw structure for debugging. */
  structureSummary?: unknown;
}

/**
 * Final report returned by analyze().
 */
export interface Report {
  complexity: BigOString;
  confidence: number;
  basis: string[];
  warnings: string[];
  details: ReportDetails;
}
