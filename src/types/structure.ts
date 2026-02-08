import type { Cost } from "./cost.js";

/** Loop bound classification from static analysis. */
export type LoopBoundKind = "linear" | "log" | "unknown";

/** Recursion pattern classification. */
export type RecursionPattern = "linear" | "log" | "unknown";

export interface LoopInfo {
  type: string;
  boundKind: LoopBoundKind;
  nestDepth: number;
  reason: string;
}

export interface RecursionInfo {
  pattern: RecursionPattern;
  reason: string;
}

/** A single path cost + reasons (for best/worst branch analysis). */
export interface PathCost {
  cost: Cost;
  reasons: string[];
}

/**
 * Complexity structure produced by the Structure Analyzer and consumed by the Complexity Analyzer.
 */
export interface ComplexityStructure {
  sizeSymbol: string | null;
  loops: LoopInfo[];
  recursion: RecursionInfo[];
  /** Cost per path (e.g. per branch); for mode best/worst/both. */
  paths: PathCost[];
  /** Dominant or combined cost for the analyzed code. */
  totalCost: Cost;
  warnings: string[];
  analyzedNodes: number;
  /** Identifiers called inside loops that are not in assumeCost. */
  callsUnknown: string[];
}
