import { describe, it, expect } from "vitest";
import { analyze } from "../src/index.js";
import {
  FIXTURE_O1,
  FIXTURE_O_N,
  FIXTURE_O_N_SQUARED,
  FIXTURE_O_LOG_N,
  FIXTURE_SEQUENTIAL_LOOPS,
  FIXTURE_AMBIGUOUS_WHILE,
  FIXTURE_RECURSION_LINEAR,
  FIXTURE_RECURSION_LOG,
  FIXTURE_ARR_LENGTH,
} from "./fixtures/sources.js";

const CONFIDENCE_THRESHOLD = 0.5;

describe("analyze integration", () => {
  it("O(1): constant function", () => {
    const report = analyze(FIXTURE_O1);
    expect(report.complexity).toBe("O(1)");
    expect(report.confidence).toBeGreaterThanOrEqual(CONFIDENCE_THRESHOLD);
  });

  it("O(n): single for i < n", () => {
    const report = analyze(FIXTURE_O_N);
    expect(report.complexity).toBe("O(n)");
    expect(report.confidence).toBeGreaterThanOrEqual(CONFIDENCE_THRESHOLD);
  });

  it("O(n^2): nested for loops", () => {
    const report = analyze(FIXTURE_O_N_SQUARED);
    expect(report.complexity).toBe("O(n^2)");
    expect(report.confidence).toBeGreaterThanOrEqual(CONFIDENCE_THRESHOLD);
  });

  it("O(log n): loop halving", () => {
    const report = analyze(FIXTURE_O_LOG_N);
    expect(report.complexity).toBe("O(log n)");
    expect(report.confidence).toBeGreaterThanOrEqual(CONFIDENCE_THRESHOLD);
  });

  it("O(n): sequential loops", () => {
    const report = analyze(FIXTURE_SEQUENTIAL_LOOPS);
    expect(report.complexity).toBe("O(n)");
  });

  it("ambiguous while: unknown or low confidence", () => {
    const report = analyze(FIXTURE_AMBIGUOUS_WHILE);
    expect(["unknown", "O(1)"]).toContain(report.complexity);
    if (report.complexity === "unknown") {
      expect(report.warnings.length).toBeGreaterThan(0);
    }
  });

  it("recursion n-1: O(n)", () => {
    const report = analyze(FIXTURE_RECURSION_LINEAR);
    expect(report.complexity).toBe("O(n)");
    expect(report.confidence).toBeGreaterThanOrEqual(CONFIDENCE_THRESHOLD);
  });

  it("recursion n/2: O(log n)", () => {
    const report = analyze(FIXTURE_RECURSION_LOG);
    expect(report.complexity).toBe("O(log n)");
    expect(report.confidence).toBeGreaterThanOrEqual(CONFIDENCE_THRESHOLD);
  });

  it("accepts function (uses toString only)", () => {
    const fn = function f(n: number) {
      for (let i = 0; i < n; i++) {}
    };
    const report = analyze(fn);
    expect(report.complexity).toBe("O(n)");
  });

  it("invalid source returns unknown report with warning", () => {
    const report = analyze("function (");
    expect(report.complexity).toBe("unknown");
    expect(report.confidence).toBe(0);
    expect(report.warnings.length).toBeGreaterThan(0);
  });

  it("arr.length fixture: linear", () => {
    const report = analyze(FIXTURE_ARR_LENGTH);
    expect(report.complexity).toBe("O(n)");
  });
});
