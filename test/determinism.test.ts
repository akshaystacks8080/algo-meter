import { describe, it, expect } from "vitest";
import { analyze } from "../src/index.js";
import { FIXTURE_O_N, FIXTURE_O_N_SQUARED } from "./fixtures/sources.js";

describe("determinism", () => {
  it("same source analyzed multiple times yields identical report", () => {
    const source = FIXTURE_O_N;
    const first = analyze(source);
    for (let i = 0; i < 10; i++) {
      const report = analyze(source);
      expect(report).toEqual(first);
    }
  });

  it("same source (nested loops) yields identical report", () => {
    const source = FIXTURE_O_N_SQUARED;
    const first = analyze(source);
    for (let i = 0; i < 5; i++) {
      expect(analyze(source)).toEqual(first);
    }
  });
});
