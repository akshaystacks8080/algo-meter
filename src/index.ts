import { getSource, parse } from "./parser/index.js";
import { analyzeStructure } from "./structure/index.js";
import { analyzeComplexity } from "./analyzer/index.js";
import { createReport, createParseErrorReport } from "./reporter/index.js";
import { DEFAULT_OPTIONS } from "./types/options.js";
import type { Report, BigOString } from "./types/report.js";
import type { AnalyzeOptions } from "./types/options.js";

/**
 * Normalize options with defaults.
 */
function normalizeOptions(options?: Partial<AnalyzeOptions>): AnalyzeOptions {
  return {
    ...DEFAULT_OPTIONS,
    ...options,
    assumeCost: { ...DEFAULT_OPTIONS.assumeCost, ...options?.assumeCost },
  };
}

/**
 * Infer Big-O time complexity from JavaScript source by static analysis only.
 * Never executes user code. Accepts source string or function (uses fn.toString() only).
 *
 * @param sourceOrFn - JavaScript source string or a function (source obtained via toString())
 * @param options - Optional analysis options (mode, maxNodes, maxDepth, assumeCost, debug)
 * @returns Report with complexity, confidence, basis, warnings, and details
 */
export function analyze(
  sourceOrFn: string | Function,
  options?: Partial<AnalyzeOptions>
): Report {
  const opts = normalizeOptions(options);
  const source = getSource(sourceOrFn);

  const parseResult = parse(source);
  if ("error" in parseResult) {
    return createParseErrorReport(parseResult.error, parseResult.loc);
  }

  const structure = analyzeStructure(parseResult.ast, opts);
  const analyzerResult = analyzeComplexity(structure, opts);
  return createReport(analyzerResult, structure, opts);
}

export type { Report, ReportDetails, BigOString, ModeResultItem } from "./types/report.js";
export type { AnalyzeOptions, AnalyzeMode } from "./types/options.js";
