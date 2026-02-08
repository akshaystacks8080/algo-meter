/**
 * Cost model for complexity: constant, log, linear, nlogn, polynomial (with exponent), or unknown.
 * Used by rules and analyzer; operations (add/multiply/dominance) live in src/rules/cost.ts.
 */
export type CostTag =
  | "constant"
  | "log"
  | "linear"
  | "nlogn"
  | "polynomial"
  | "unknown";

export interface Cost {
  tag: CostTag;
  /** For polynomial: exponent k in O(n^k). */
  exponent?: number;
}
