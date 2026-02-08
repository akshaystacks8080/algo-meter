import type { Cost, CostTag } from "../types/cost.js";
import type { BigOString } from "../types/report.js";

/** Constant cost O(1). */
export const COST_CONSTANT: Cost = { tag: "constant" };
/** Log cost O(log n). */
export const COST_LOG: Cost = { tag: "log" };
/** Linear cost O(n). */
export const COST_LINEAR: Cost = { tag: "linear" };
/** Linearithmic cost O(n log n). */
export const COST_NLOG: Cost = { tag: "nlogn" };
/** Unknown cost. */
export const COST_UNKNOWN: Cost = { tag: "unknown" };

export function costPolynomial(exponent: number): Cost {
  return { tag: "polynomial", exponent };
}

/**
 * Order for dominance: constant < log < linear < nlogn < polynomial (by exponent) < unknown.
 * Returns a number: negative if a < b, positive if a > b, 0 if equal.
 */
function costOrder(a: Cost, b: Cost): number {
  const rank = (c: Cost): number => {
    switch (c.tag) {
      case "constant":
        return 0;
      case "log":
        return 1;
      case "linear":
        return 2;
      case "nlogn":
        return 3;
      case "polynomial":
        return 4 + (c.exponent ?? 2) / 10;
      case "unknown":
        return 10;
      default:
        return 10;
    }
  };
  const ra = rank(a);
  const rb = rank(b);
  if (ra !== rb) return ra - rb;
  if (a.tag === "polynomial" && b.tag === "polynomial") {
    return (a.exponent ?? 0) - (b.exponent ?? 0);
  }
  return 0;
}

/**
 * Add costs for sequential blocks (dominant term wins in Big-O).
 */
export function addCosts(a: Cost, b: Cost): Cost {
  if (a.tag === "unknown" || b.tag === "unknown") return COST_UNKNOWN;
  return costOrder(a, b) >= 0 ? a : b;
}

/**
 * Multiply costs for nested constructs (e.g. nested loops).
 */
export function multiplyCosts(a: Cost, b: Cost): Cost {
  if (a.tag === "unknown" || b.tag === "unknown") return COST_UNKNOWN;
  if (a.tag === "constant") return b;
  if (b.tag === "constant") return a;
  if (a.tag === "log" && b.tag === "log") return COST_LOG;
  if (a.tag === "log" && b.tag === "linear") return COST_NLOG;
  if (a.tag === "linear" && b.tag === "log") return COST_NLOG;
  if (a.tag === "linear" && b.tag === "linear") return costPolynomial(2);
  if (a.tag === "linear" && b.tag === "nlogn") return costPolynomial(2);
  if (a.tag === "nlogn" && b.tag === "linear") return costPolynomial(2);
  if (a.tag === "nlogn" && b.tag === "nlogn") return costPolynomial(2);
  if (a.tag === "polynomial" && b.tag === "polynomial") {
    const ka = a.exponent ?? 1;
    const kb = b.exponent ?? 1;
    return costPolynomial(ka + kb);
  }
  if (a.tag === "polynomial") {
    const ka = a.exponent ?? 1;
    if (b.tag === "linear") return costPolynomial(ka + 1);
    if (b.tag === "log") return costPolynomial(ka);
  }
  if (b.tag === "polynomial") {
    const kb = b.exponent ?? 1;
    if (a.tag === "linear") return costPolynomial(kb + 1);
    if (a.tag === "log") return costPolynomial(kb);
  }
  return COST_UNKNOWN;
}

/**
 * Return the dominant (maximum) cost from a list.
 */
export function dominantCost(costs: Cost[]): Cost {
  if (costs.length === 0) return COST_CONSTANT;
  return costs.reduce((acc, c) => (costOrder(acc, c) >= 0 ? acc : c));
}

/**
 * Return the minimum cost from a list (for best-case).
 */
export function minCost(costs: Cost[]): Cost {
  if (costs.length === 0) return COST_CONSTANT;
  return costs.reduce((acc, c) => (costOrder(acc, c) <= 0 ? acc : c));
}

/**
 * Map a Cost to the corresponding BigOString for the report.
 */
export function costToBigO(cost: Cost): BigOString {
  switch (cost.tag) {
    case "constant":
      return "O(1)";
    case "log":
      return "O(log n)";
    case "linear":
      return "O(n)";
    case "nlogn":
      return "O(n log n)";
    case "polynomial":
      if (cost.exponent === 2) return "O(n^2)";
      if (cost.exponent === 3) return "O(n^3)";
      if (cost.exponent !== undefined && cost.exponent >= 1) return "O(n^k)";
      return "O(n^2)";
    case "unknown":
    default:
      return "unknown";
  }
}
