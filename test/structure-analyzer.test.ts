import { describe, it, expect } from "vitest";
import { parse } from "../src/parser/index.js";
import { analyzeStructure } from "../src/structure/index.js";
import {
  FIXTURE_O1,
  FIXTURE_O_N,
  FIXTURE_O_N_SQUARED,
  FIXTURE_O_LOG_N,
  FIXTURE_RECURSION_LINEAR,
  FIXTURE_RECURSION_LOG,
  FIXTURE_ARR_LENGTH,
} from "./fixtures/sources.js";

function parseAndStructure(source: string) {
  const result = parse(source);
  if ("error" in result) throw new Error(result.error);
  return analyzeStructure(result.ast, { maxNodes: 50_000, maxDepth: 200 });
}

describe("analyzeStructure", () => {
  it("O(1) fixture: no loops, no recursion", () => {
    const s = parseAndStructure(FIXTURE_O1);
    expect(s.loops).toHaveLength(0);
    expect(s.recursion).toHaveLength(0);
    expect(s.sizeSymbol).toBe("n");
    expect(s.totalCost.tag).toBe("constant");
  });

  it("O(n) fixture: one linear loop", () => {
    const s = parseAndStructure(FIXTURE_O_N);
    expect(s.loops).toHaveLength(1);
    expect(s.loops[0].boundKind).toBe("linear");
    expect(s.sizeSymbol).toBe("n");
    expect(s.totalCost.tag).toBe("linear");
  });

  it("O(n^2) fixture: two nested linear loops", () => {
    const s = parseAndStructure(FIXTURE_O_N_SQUARED);
    expect(s.loops.length).toBeGreaterThanOrEqual(2);
    expect(s.totalCost.tag).toBe("polynomial");
    expect(s.totalCost.exponent).toBe(2);
  });

  it("O(log n) fixture: loop with i *= 2", () => {
    const s = parseAndStructure(FIXTURE_O_LOG_N);
    expect(s.loops).toHaveLength(1);
    expect(s.loops[0].boundKind).toBe("log");
    expect(s.totalCost.tag).toBe("log");
  });

  it("recursion n-1: linear pattern", () => {
    const s = parseAndStructure(FIXTURE_RECURSION_LINEAR);
    expect(s.recursion.length).toBeGreaterThanOrEqual(1);
    expect(s.recursion[0].pattern).toBe("linear");
  });

  it("recursion n/2: log pattern", () => {
    const s = parseAndStructure(FIXTURE_RECURSION_LOG);
    expect(s.recursion.length).toBeGreaterThanOrEqual(1);
    expect(s.recursion[0].pattern).toBe("log");
  });

  it("arr.length as size symbol", () => {
    const s = parseAndStructure(FIXTURE_ARR_LENGTH);
    expect(s.sizeSymbol).toBeTruthy();
    expect(s.loops).toHaveLength(1);
  });

  it("returns structure shape with details", () => {
    const s = parseAndStructure(FIXTURE_O_N);
    expect(s).toHaveProperty("paths");
    expect(s).toHaveProperty("warnings");
    expect(s).toHaveProperty("analyzedNodes");
    expect(s).toHaveProperty("callsUnknown");
  });
});
