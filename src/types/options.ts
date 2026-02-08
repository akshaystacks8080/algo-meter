import type { BigOString } from "./report.js";

/**
 * Analysis mode: worst-case (max cost path), best-case (min cost path), or both.
 */
export type AnalyzeMode = "worst" | "best" | "both";

/**
 * Options for analyze().
 */
export interface AnalyzeOptions {
  /** Which cost path to report: worst (default), best, or both. */
  mode: AnalyzeMode;
  /** Maximum AST nodes to visit before aborting (safety limit). */
  maxNodes: number;
  /** Maximum nesting depth during traversal. */
  maxDepth: number;
  /** Optional: assume cost for known built-in or function calls by name. */
  assumeCost: Record<string, BigOString>;
  /** Include raw structure summary in report.details. */
  debug: boolean;
}

/** Default options. */
export const DEFAULT_OPTIONS: AnalyzeOptions = {
  mode: "worst",
  maxNodes: 50_000,
  maxDepth: 200,
  assumeCost: {},
  debug: false,
};
