import type { Report, ReportDetails } from "../types/report.js";
import type { ComplexityStructure } from "../types/structure.js";
import type { AnalyzeOptions } from "../types/options.js";
import type { AnalyzerResult } from "../analyzer/complexity-analyzer.js";

/**
 * Build report.details from structure and options.
 */
function buildDetails(
  structure: ComplexityStructure,
  options: AnalyzeOptions,
  analyzerResult: AnalyzerResult
): ReportDetails {
  const loopSummary = {
    count: structure.loops.length,
    maxNestDepth: structure.loops.length
      ? Math.max(...structure.loops.map((l) => l.nestDepth))
      : 0,
    boundKinds: [...new Set(structure.loops.map((l) => l.boundKind))],
  };
  const recursionSummary = {
    patterns: structure.recursion.map((r) => r.pattern),
    count: structure.recursion.length,
  };
  const details: ReportDetails = {
    sizeSymbol: structure.sizeSymbol,
    loopSummary,
    recursionSummary,
    callsUnknown: structure.callsUnknown,
    analyzedNodes: structure.analyzedNodes,
  };
  if (analyzerResult.modeResult) {
    details.modeResult = analyzerResult.modeResult;
  }
  if (options.debug) {
    details.structureSummary = {
      loops: structure.loops,
      recursion: structure.recursion,
      paths: structure.paths,
    };
  }
  return details;
}

/**
 * Create the final Report from analyzer result, structure, and options.
 */
export function createReport(
  analyzerResult: AnalyzerResult,
  structure: ComplexityStructure,
  options: AnalyzeOptions,
  parseWarning?: string
): Report {
  const warnings = [...structure.warnings];
  if (parseWarning) warnings.unshift(parseWarning);

  const details = buildDetails(structure, options, analyzerResult);

  return {
    complexity: analyzerResult.complexity,
    confidence: analyzerResult.confidence,
    basis: analyzerResult.basis,
    warnings,
    details,
  };
}

/**
 * Create a report for parse failure (no structure/analyzer result).
 */
export function createParseErrorReport(
  parseError: string,
  loc?: { line: number; column: number }
): Report {
  const warning = loc
    ? `Parse error at line ${loc.line}, column ${loc.column}: ${parseError}`
    : `Parse error: ${parseError}`;
  return {
    complexity: "unknown",
    confidence: 0,
    basis: [],
    warnings: [warning],
    details: {
      sizeSymbol: null,
      loopSummary: { count: 0, maxNestDepth: 0, boundKinds: [] },
      recursionSummary: { patterns: [], count: 0 },
      callsUnknown: [],
      analyzedNodes: 0,
    },
  };
}
