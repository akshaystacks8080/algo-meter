import { describe, it, expect } from "vitest";
import { getSource, parse } from "../src/parser/index.js";

describe("getSource", () => {
  it("returns string as-is", () => {
    const s = "function f() {}";
    expect(getSource(s)).toBe(s);
  });

  it("returns function toString() when given function (never calls it)", () => {
    let called = false;
    const fn = function foo(n: number) {
      called = true;
      return n;
    };
    const source = getSource(fn);
    expect(called).toBe(false);
    expect(typeof source).toBe("string");
    expect(source).toContain("foo");
  });
});

describe("parse", () => {
  it("returns ast and source for valid JavaScript", () => {
    const source = "function f(n) { return n; }";
    const result = parse(source);
    expect("ast" in result).toBe(true);
    expect("source" in result).toBe(true);
    if ("ast" in result) {
      expect(result.ast.type).toBe("Program");
      expect(result.ast.body.length).toBeGreaterThan(0);
      expect(result.source).toBe(source);
    }
  });

  it("returns error for invalid source", () => {
    const result = parse("function (");
    expect("error" in result).toBe(true);
    if ("error" in result) {
      expect(result.error.length).toBeGreaterThan(0);
    }
  });

  it("returns location when parser provides pos", () => {
    const result = parse("x + ");
    expect("error" in result).toBe(true);
    if ("error" in result && result.loc) {
      expect(typeof result.loc.line).toBe("number");
      expect(typeof result.loc.column).toBe("number");
    }
  });
});
