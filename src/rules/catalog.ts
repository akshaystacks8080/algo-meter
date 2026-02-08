/**
 * Rule catalog for documentation and optional dispatch.
 * Each rule has id, description, and is used by the structure analyzer.
 */

export const RULE_IDS = {
  SIZE_SYMBOL: "size-symbol",
  LOOPS: "loops",
  RECURSION: "recursion",
} as const;

export const RULE_DESCRIPTIONS: Record<string, string> = {
  [RULE_IDS.SIZE_SYMBOL]: "Identify primary size symbol from first parameter or .length usages",
  [RULE_IDS.LOOPS]: "Detect and classify loops (for/while/do/forOf/forIn) and bound kind (linear/log/unknown)",
  [RULE_IDS.RECURSION]: "Detect direct self-calls and classify recursion argument (n-1 → linear, n/2 → log)",
};

export interface RuleMatchResult {
  id: string;
  description: string;
  /** Optional result for this rule (structure-specific). */
  result?: unknown;
}
