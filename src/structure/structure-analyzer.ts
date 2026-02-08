import type { Program } from "../parser/parser.js";
import type { AnalyzeOptions } from "../types/options.js";
import type {
  ComplexityStructure,
  LoopInfo,
  RecursionInfo,
  PathCost,
} from "../types/structure.js";
import type { Cost } from "../types/cost.js";
import {
  findSizeSymbol,
  detectLoops,
  detectRecursion,
  COST_CONSTANT,
  COST_LINEAR,
  COST_LOG,
  COST_UNKNOWN,
  addCosts,
  multiplyCosts,
  dominantCost,
} from "../rules/index.js";

/**
 * Map loop bound kind to Cost for a single loop.
 */
function loopBoundToCost(boundKind: string): Cost {
  switch (boundKind) {
    case "linear":
      return COST_LINEAR;
    case "log":
      return COST_LOG;
    default:
      return COST_UNKNOWN;
  }
}

/**
 * Compute combined cost of loops: nested loops multiply, sequential add.
 * We have a list of loops with nestDepth; we need to group by nesting and multiply within nest, then add across.
 * Simplified: group loops by nest depth. At each depth level, multiply costs of loops at that depth.
 * Then add costs across depth levels? Actually: two nested loops (depth 1 and 2) => multiply. Two sequential loops (both depth 1) => add.
 * So we need to know which loops are nested inside which. Loop A nestDepth 1, Loop B nestDepth 2 => B is inside A => multiply.
 * So: sort by nestDepth. For each depth level, we have one "layer". Cost = product of (cost of each loop at max depth) * ... for inner layers.
 * Actually: if we have loops at depths 1, 2, 2 (two inner loops at same level), then cost = outer * inner1 * inner2. So we need to multiply all loop costs that are in the same "chain" of nesting. Simpler approach: sort loops by nestDepth ascending. Multiply all costs. That gives us nested. For sequential loops (same depth, not nested), we'd add. Detecting "sequential" vs "nested" is structural: two loops at depth 1 that are siblings => add. Two loops at depth 1 and 2 => multiply. So: maxNestDepth = max(loop.nestDepth). For each depth d from 1 to maxNestDepth, take loops with nestDepth === d. If multiple at same depth, they're siblings => add. Then multiply across depths. So cost_at_depth(d) = addCosts(loop1.cost, loop2.cost, ...) for loops at depth d. Total = multiply cost_at_depth(1), cost_at_depth(2), ...
 */
function computeLoopCost(loops: LoopInfo[]): Cost {
  if (loops.length === 0) return COST_CONSTANT;
  const byDepth = new Map<number, Cost[]>();
  for (const l of loops) {
    const cost = loopBoundToCost(l.boundKind);
    if (!byDepth.has(l.nestDepth)) byDepth.set(l.nestDepth, []);
    byDepth.get(l.nestDepth)!.push(cost);
  }
  const depths = Array.from(byDepth.keys()).sort((a, b) => a - b);
  let total: Cost = COST_CONSTANT;
  for (const d of depths) {
    const costs = byDepth.get(d)!;
    const atDepth = costs.length === 1 ? costs[0]! : costs.reduce(addCosts);
    total = total.tag === "constant" ? atDepth : multiplyCosts(total, atDepth);
  }
  return total;
}

/**
 * Map recursion pattern to Cost.
 */
function recursionToCost(pattern: string): Cost {
  switch (pattern) {
    case "linear":
      return COST_LINEAR;
    case "log":
      return COST_LOG;
    default:
      return COST_UNKNOWN;
  }
}

/**
 * Compute recursion cost (single pattern or dominant if multiple).
 */
function computeRecursionCost(recursion: RecursionInfo[]): Cost | null {
  if (recursion.length === 0) return null;
  const costs = recursion.map((r) => recursionToCost(r.pattern));
  const hasUnknown = costs.some((c) => c.tag === "unknown");
  if (hasUnknown) return COST_UNKNOWN;
  return costs.reduce((a, b) => (a.tag === "linear" || b.tag === "linear" ? COST_LINEAR : a));
}

/**
 * Analyze AST and produce ComplexityStructure (size symbol, loops, recursion, costs, warnings).
 */
export function analyzeStructure(
  ast: Program,
  options: Pick<AnalyzeOptions, "maxNodes" | "maxDepth">
): ComplexityStructure {
  const warnings: string[] = [];
  const { maxNodes, maxDepth } = options;

  const { sizeSymbol, reason: sizeReason } = findSizeSymbol(ast);

  const loopContext = {
    sizeSymbol,
    maxNodes,
    maxDepth,
    nodeCount: 0,
    depth: 0,
    limitHit: false,
  };
  const { loops, warnings: loopWarnings } = detectLoops(ast, loopContext);
  warnings.push(...loopWarnings);
  const analyzedNodes = loopContext.nodeCount;

  const { recursion, warnings: recWarnings } = detectRecursion(ast, sizeSymbol);
  warnings.push(...recWarnings);

  const loopCost = computeLoopCost(loops);
  const recCost = computeRecursionCost(recursion);

  const totalCost: Cost =
    recCost !== null
      ? dominantCost([loopCost, recCost])
      : loopCost;

  const reasons: string[] = [];
  if (sizeSymbol) reasons.push(sizeReason);
  for (const l of loops) reasons.push(l.reason);
  for (const r of recursion) reasons.push(r.reason);
  if (reasons.length === 0) reasons.push("no loops or recursion");

  const paths: PathCost[] = [{ cost: totalCost, reasons }];

  return {
    sizeSymbol,
    loops,
    recursion,
    paths,
    totalCost,
    warnings,
    analyzedNodes,
    callsUnknown: [], // TODO: collect unknown call names inside loops if needed
  };
}
