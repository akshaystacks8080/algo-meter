import { describe, it, expect } from "vitest";
import { createReport, createParseErrorReport } from "../src/reporter/index.js";
import type { AnalyzerResult } from "../src/analyzer/complexity-analyzer.js";
import type { ComplexityStructure } from "../src/types/structure.js";
import { DEFAULT_OPTIONS } from "../src/types/options.js";

const mockStructure: ComplexityStructure = {
  sizeSymbol: "n",
  loops: [{ type: "for", boundKind: "linear", nestDepth: 1, reason: "i < n" }],
  recursion: [],
  paths: [{ cost: { tag: "linear" }, reasons: ["one loop"] }],
  totalCost: { tag: "linear" },
  warnings: [],
  analyzedNodes: 5,
  callsUnknown: [],
};

const mockResult: AnalyzerResult = {
  complexity: "O(n)",
  confidence: 0.9,
  basis: ["one loop"],
};

describe("createReport", () => {
  it("produces Report with all required fields", () => {
    const report = createReport(mockResult, mockStructure, DEFAULT_OPTIONS);
    expect(report).toHaveProperty("complexity", "O(n)");
    expect(report).toHaveProperty("confidence", 0.9);
    expect(report).toHaveProperty("basis");
    expect(report).toHaveProperty("warnings");
    expect(report).toHaveProperty("details");
    expect(report.details).toHaveProperty("sizeSymbol", "n");
    expect(report.details).toHaveProperty("loopSummary");
    expect(report.details.loopSummary).toHaveProperty("count", 1);
    expect(report.details.loopSummary).toHaveProperty("maxNestDepth");
    expect(report.details).toHaveProperty("recursionSummary");
    expect(report.details).toHaveProperty("callsUnknown");
    expect(report.details).toHaveProperty("analyzedNodes", 5);
  });

  it("includes modeResult when options.mode is both", () => {
    const resultWithBoth: AnalyzerResult = {
      ...mockResult,
      modeResult: {
        best: { complexity: "O(1)", confidence: 0.8, basis: [] },
        worst: { complexity: "O(n)", confidence: 0.9, basis: [] },
      },
    };
    const report = createReport(resultWithBoth, mockStructure, {
      ...DEFAULT_OPTIONS,
      mode: "both",
    });
    expect(report.details.modeResult).toBeDefined();
    expect(report.details.modeResult?.best.complexity).toBe("O(1)");
    expect(report.details.modeResult?.worst.complexity).toBe("O(n)");
  });

  it("includes structureSummary when options.debug is true", () => {
    const report = createReport(mockResult, mockStructure, {
      ...DEFAULT_OPTIONS,
      debug: true,
    });
    expect(report.details.structureSummary).toBeDefined();
  });

  it("prepends parse warning when provided", () => {
    const report = createReport(mockResult, mockStructure, DEFAULT_OPTIONS, "Parse failed");
    expect(report.warnings[0]).toContain("Parse");
  });
});

describe("createParseErrorReport", () => {
  it("returns unknown complexity and confidence 0", () => {
    const report = createParseErrorReport("Unexpected token");
    expect(report.complexity).toBe("unknown");
    expect(report.confidence).toBe(0);
    expect(report.basis).toEqual([]);
    expect(report.warnings.length).toBeGreaterThan(0);
    expect(report.details.analyzedNodes).toBe(0);
  });

  it("includes location in warning when loc provided", () => {
    const report = createParseErrorReport("Unexpected token", { line: 2, column: 5 });
    expect(report.warnings[0]).toContain("line 2");
    expect(report.warnings[0]).toContain("column 5");
  });
});
