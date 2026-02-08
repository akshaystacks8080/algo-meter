import * as acorn from "acorn";

const ACORN_OPTIONS: acorn.Options = {
  ecmaVersion: "latest",
  sourceType: "module",
};

export type Program = acorn.Node & { type: "Program"; body: acorn.Node[] };

export interface ParseSuccess {
  ast: Program;
  source: string;
}

export interface ParseError {
  error: string;
  loc?: { line: number; column: number };
}

export type ParseResult = ParseSuccess | ParseError;

/**
 * Get source string from user input. If a function is passed, return its string form
 * via toString() only — the function is never called.
 */
export function getSource(sourceOrFn: string | Function): string {
  if (typeof sourceOrFn === "function") {
    return sourceOrFn.toString();
  }
  return sourceOrFn;
}

/**
 * Parse JavaScript source into an AST. Uses Acorn with ecmaVersion "latest"
 * and sourceType "module". On parse error, returns error object with message and location.
 */
export function parse(source: string): ParseResult {
  try {
    const ast = acorn.parse(source, ACORN_OPTIONS) as Program;
    return { ast, source };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const loc =
      err &&
      typeof err === "object" &&
      "pos" in err &&
      typeof (err as { pos: number }).pos === "number"
        ? locationFromOffset(source, (err as { pos: number }).pos)
        : undefined;
    return { error: message, loc };
  }
}

function locationFromOffset(
  source: string,
  offset: number
): { line: number; column: number } {
  let line = 1;
  let column = 0;
  for (let i = 0; i < offset && i < source.length; i++) {
    if (source[i] === "\n") {
      line++;
      column = 0;
    } else {
      column++;
    }
  }
  return { line, column };
}
