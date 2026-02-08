import { describe, it, expect } from "vitest";
import { analyzeComplexity } from "../src/analyzer/index.js";
import {
  COST_CONSTANT,
  COST_LINEAR,
  COST_LOG,
  costPolynomial,
  COST_UNKNOWN,
} from "../src/rules/cost.js";
import type { ComplexityStructure } from "../src/types/structure.js";

function makeStructure(overrides: Partial<ComplexityStructure>): ComplexityStructure {
  return {
    sizeSymbol: "n",
    loops: [],
    recursion: [],
    paths: [{ cost: COST_CONSTANT, reasons: [] }],
    totalCost: COST_CONSTANT,
    warnings: [],
    analyzedNodes: 10,
    callsUnknown: [],
    ...overrides,
  };
}

describe("analyzeComplexity", () => {
  it("maps constant cost to O(1)", () => {
    const s = makeStructure({
      paths: [{ cost: COST_CONSTANT, reasons: ["no work"] }],
      totalCost: COST_CONSTANT,
    });
    const r = analyzeComplexity(s, { mode: "worst", assumeCost: {} });
    expect(r.complexity).toBe("O(1)");
    expect(r.confidence).toBeGreaterThan(0);
  });

  it("maps linear cost to O(n)", () => {
    const s = makeStructure({
      paths: [{ cost: COST_LINEAR, reasons: ["one loop"] }],
      totalCost: COST_LINEAR,
    });
    const r = analyzeComplexity(s, { mode: "worst", assumeCost: {} });
    expect(r.complexity).toBe("O(n)");
  });

  it("maps log cost to O(log n)", () => {
    const s = makeStructure({
      paths: [{ cost: COST_LOG, reasons: ["halving loop"] }],
      totalCost: COST_LOG,
    });
    const r = analyzeComplexity(s, { mode: "worst", assumeCost: {} });
    expect(r.complexity).toBe("O(log n)");
  });

  it("maps polynomial 2 to O(n^2)", () => {
    const s = makeStructure({
      paths: [{ cost: costPolynomial(2), reasons: ["nested loops"] }],
      totalCost: costPolynomial(2),
    });
    const r = analyzeComplexity(s, { mode: "worst", assumeCost: {} });
    expect(r.complexity).toBe("O(n^2)");
  });

  it("unknown cost yields confidence <= 0.5", () => {
    const s = makeStructure({
      paths: [{ cost: COST_UNKNOWN, reasons: [] }],
      totalCost: COST_UNKNOWN,
      sizeSymbol: null,
    });
    const r = analyzeComplexity(s, { mode: "worst", assumeCost: {} });
    expect(r.complexity).toBe("unknown");
    expect(r.confidence).toBeLessThanOrEqual(0.5);
  });

  it("mode both returns modeResult with best and worst", () => {
    const s = makeStructure({
      paths: [
        { cost: COST_CONSTANT, reasons: ["early exit"] },
        { cost: COST_LINEAR, reasons: ["full loop"] },
      ],
      totalCost: COST_LINEAR,
    });
    const r = analyzeComplexity(s, { mode: "both", assumeCost: {} });
    expect(r.modeResult).toBeDefined();
    expect(r.modeResult?.best).toBeDefined();
    expect(r.modeResult?.worst).toBeDefined();
    expect(r.modeResult?.best.complexity).toBe("O(1)");
    expect(r.modeResult?.worst.complexity).toBe("O(n)");
  });
});
