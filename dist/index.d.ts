/**
 * Supported Big-O complexity strings returned by the analyzer.
 */
type BigOString = "O(1)" | "O(log n)" | "O(n)" | "O(n log n)" | "O(n^2)" | "O(n^3)" | "O(n^k)" | "unknown";
/**
 * Sub-report for a single mode (best or worst).
 */
interface ModeResultItem {
    complexity: BigOString;
    confidence: number;
    basis: string[];
}
/**
 * Details attached to the report (structure summary, counts, etc.).
 */
interface ReportDetails {
    sizeSymbol: string | null;
    loopSummary: {
        count: number;
        maxNestDepth: number;
        boundKinds: string[];
    };
    recursionSummary: {
        patterns: string[];
        count: number;
    };
    callsUnknown: string[];
    analyzedNodes: number;
    modeResult?: {
        best: ModeResultItem;
        worst: ModeResultItem;
    };
    /** Present when options.debug is true: raw structure for debugging. */
    structureSummary?: unknown;
}
/**
 * Final report returned by analyze().
 */
interface Report {
    complexity: BigOString;
    confidence: number;
    basis: string[];
    warnings: string[];
    details: ReportDetails;
}

/**
 * Analysis mode: worst-case (max cost path), best-case (min cost path), or both.
 */
type AnalyzeMode = "worst" | "best" | "both";
/**
 * Options for analyze().
 */
interface AnalyzeOptions {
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

/**
 * Infer Big-O time complexity from JavaScript source by static analysis only.
 * Never executes user code. Accepts source string or function (uses fn.toString() only).
 *
 * @param sourceOrFn - JavaScript source string or a function (source obtained via toString())
 * @param options - Optional analysis options (mode, maxNodes, maxDepth, assumeCost, debug)
 * @returns Report with complexity, confidence, basis, warnings, and details
 */
declare function analyze(sourceOrFn: string | Function, options?: Partial<AnalyzeOptions>): Report;

export { type AnalyzeMode, type AnalyzeOptions, type BigOString, type ModeResultItem, type Report, type ReportDetails, analyze };
