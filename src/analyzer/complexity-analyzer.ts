import type { ComplexityStructure, PathCost } from "../types/structure.js";
import type { AnalyzeOptions } from "../types/options.js";
import type { BigOString } from "../types/report.js";
import type { ModeResultItem } from "../types/report.js";
import { costToBigO, dominantCost, minCost } from "../rules/cost.js";

export interface AnalyzerResult {
  complexity: BigOString;
  confidence: number;
  basis: string[];
  modeResult?: { best: ModeResultItem; worst: ModeResultItem };
}

const CONFIDENCE_PENALTY = {
  unknownBound: 0.2,
  noSizeSymbol: 0.3,
  limitHit: 0.4,
  callsUnknown: 0.1,
};

/**
 * Compute confidence: start at 1.0, subtract for ambiguities, clamp [0,1].
 * If complexity is "unknown", clamp confidence to <= 0.5.
 */
function computeConfidence(
  structure: ComplexityStructure,
  complexity: BigOString
): number {
  let c = 1.0;
  const hasUnknownBound = structure.loops.some((l) => l.boundKind === "unknown");
  if (hasUnknownBound) c -= CONFIDENCE_PENALTY.unknownBound;
  if (!structure.sizeSymbol) c -= CONFIDENCE_PENALTY.noSizeSymbol;
  if (structure.warnings.some((w) => w.includes("maxNodes") || w.includes("maxDepth"))) {
    c -= CONFIDENCE_PENALTY.limitHit;
  }
  if (structure.callsUnknown.length > 0) {
    c -= CONFIDENCE_PENALTY.callsUnknown * Math.min(structure.callsUnknown.length, 3);
  }
  c = Math.max(0, Math.min(1, c));
  if (complexity === "unknown") {
    c = Math.min(c, 0.5);
  }
  return c;
}

/**
 * Build basis strings from structure paths (reasons).
 */
function buildBasis(structure: ComplexityStructure): string[] {
  const basis: string[] = [];
  if (structure.paths.length > 0) {
    basis.push(...structure.paths[0]!.reasons);
  }
  return basis;
}

/**
 * Analyze complexity structure and return Big-O, confidence, basis, and optional modeResult.
 */
export function analyzeComplexity(
  structure: ComplexityStructure,
  options: Pick<AnalyzeOptions, "mode" | "assumeCost">
): AnalyzerResult {
  const { mode, assumeCost } = options;
  const paths = structure.paths;

  if (paths.length === 0) {
    return {
      complexity: "unknown",
      confidence: 0.5,
      basis: ["no cost path"],
      modeResult: undefined,
    };
  }

  const worstCost = dominantCost(paths.map((p) => p.cost));
  const bestCost = minCost(paths.map((p) => p.cost));
  const complexityWorst = costToBigO(worstCost);
  const complexityBest = costToBigO(bestCost);

  const basis = buildBasis(structure);
  let complexity: BigOString;
  let confidence: number;

  if (mode === "both") {
    confidence = Math.min(
      computeConfidence(structure, complexityWorst),
      computeConfidence(structure, complexityBest)
    );
    return {
      complexity: complexityWorst,
      confidence,
      basis,
      modeResult: {
        best: {
          complexity: complexityBest,
          confidence: computeConfidence(structure, complexityBest),
          basis,
        },
        worst: {
          complexity: complexityWorst,
          confidence: computeConfidence(structure, complexityWorst),
          basis,
        },
      },
    };
  }

  if (mode === "best") {
    complexity = complexityBest;
  } else {
    complexity = complexityWorst;
  }
  confidence = computeConfidence(structure, complexity);

  return {
    complexity,
    confidence,
    basis,
    modeResult: undefined,
  };
}
