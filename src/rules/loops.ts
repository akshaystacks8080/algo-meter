import type { Program } from "../parser/parser.js";
import type { LoopInfo, LoopBoundKind } from "../types/structure.js";

export interface LoopContext {
  sizeSymbol: string | null;
  maxNodes: number;
  maxDepth: number;
  /** Mutable: incremented during walk. */
  nodeCount: number;
  /** Mutable: current nesting depth. */
  depth: number;
  /** Mutable: set when limit hit. */
  limitHit: boolean;
}

interface WalkNode {
  type: string;
  [key: string]: unknown;
}

/**
 * Classify ForStatement: linear (i < n with i++), log (halving/doubling), or unknown.
 */
function classifyFor(
  node: WalkNode,
  sizeSymbol: string | null
): { kind: LoopBoundKind; reason: string } {
  const test = node.test as WalkNode | undefined;
  const update = node.update as WalkNode | undefined;
  const init = node.init as WalkNode | undefined;

  if (!sizeSymbol) {
    return { kind: "unknown", reason: "no size symbol" };
  }

  // Check update for log pattern: i *= 2, i /= 2, n /= 2, n >>= 1
  const testRightMatchesSize = (right: WalkNode): boolean => {
    if (!sizeSymbol) return false;
    if (right.type === "Identifier" && right.name === sizeSymbol) return true;
    if (right.type === "MemberExpression") {
      const obj = right.object as WalkNode;
      const prop = right.property as WalkNode;
      if (obj.type === "Identifier" && prop.type === "Identifier" && prop.name === "length") {
        const key = (obj.name as string) + ".length";
        if (key === sizeSymbol) return true;
        if (obj.name === sizeSymbol) return true; // size symbol is "arr", bound is arr.length
      }
    }
    return false;
  };

  if (update) {
    if (update.type === "UpdateExpression" && update.operator === "++") {
      if (test?.type === "BinaryExpression") {
        const left = test.left as WalkNode;
        const right = test.right as WalkNode;
        const op = test.operator as string;
        if ((op === "<" || op === "<=") && testRightMatchesSize(right)) {
          return { kind: "linear", reason: `loop bound i < ${sizeSymbol} with i++` };
        }
        if ((op === "<" || op === "<=") && left.type === "Identifier" && left.name === sizeSymbol) {
          return { kind: "linear", reason: `loop bound ${sizeSymbol} with increment` };
        }
      }
    }
    if (update.type === "AssignmentExpression") {
      const op = update.operator as string;
      const right = update.right as WalkNode;
      if (op === "*=" && right?.type === "Literal" && right.value === 2) {
        return { kind: "log", reason: "loop update i *= 2" };
      }
      if (op === "/=" && right?.type === "Literal" && right.value === 2) {
        return { kind: "log", reason: "loop update n /= 2" };
      }
      if (op === ">>=" && right?.type === "Literal" && right.value === 1) {
        return { kind: "log", reason: "loop update n >>= 1" };
      }
    }
  }

  // ForOf/ForIn over iterable: treat as linear if we can't tell
  return { kind: "unknown", reason: "unrecognized for loop bound" };
}

/**
 * Classify WhileStatement / DoWhileStatement: look for n > 1 with n = n/2 or n>>=1 (log),
 * or i < n with i++ (linear). Otherwise unknown.
 */
function classifyWhile(
  node: WalkNode,
  sizeSymbol: string | null
): { kind: LoopBoundKind; reason: string } {
  const test = node.test as WalkNode | undefined;
  if (!sizeSymbol || !test) return { kind: "unknown", reason: "no size symbol or test" };

  // We would need to inspect body for update; simple heuristic: BinaryExpression test
  if (test.type === "BinaryExpression") {
    const left = test.left as WalkNode;
    const right = test.right as WalkNode;
    const op = test.operator as string;
    if (
      (op === ">" || op === ">=") &&
      (left.type === "Identifier" && left.name === sizeSymbol) &&
      (right?.type === "Literal" && (right.value === 1 || right.value === 0))
    ) {
      return { kind: "log", reason: `while ${sizeSymbol} > 1 (assume halving in body)` };
    }
    if (
      (op === "<" || op === "<=") &&
      (right.type === "Identifier" && right.name === sizeSymbol)
    ) {
      return { kind: "linear", reason: `while i < ${sizeSymbol} (assume increment in body)` };
    }
  }
  return { kind: "unknown", reason: "unrecognized while condition" };
}

function getLoopType(node: WalkNode): string {
  switch (node.type) {
    case "ForStatement":
      return "for";
    case "WhileStatement":
      return "while";
    case "DoWhileStatement":
      return "do-while";
    case "ForOfStatement":
      return "for-of";
    case "ForInStatement":
      return "for-in";
    default:
      return node.type as string;
  }
}

function visit(
  node: WalkNode | null | undefined,
  context: LoopContext,
  loopStack: number[],
  loops: LoopInfo[]
): void {
  if (context.limitHit || !node) return;
  context.nodeCount++;
  if (context.nodeCount > context.maxNodes) {
    context.limitHit = true;
    return;
  }
  context.depth++;
  if (context.depth > context.maxDepth) {
    context.limitHit = true;
    context.depth--;
    return;
  }

  const loopTypes = ["ForStatement", "WhileStatement", "DoWhileStatement", "ForOfStatement", "ForInStatement"];
  if (loopTypes.includes(node.type)) {
    const nestDepth = loopStack.length + 1;
    let kind: LoopBoundKind;
    let reason: string;
    if (node.type === "ForStatement") {
      const r = classifyFor(node, context.sizeSymbol);
      kind = r.kind;
      reason = r.reason;
    } else if (node.type === "WhileStatement" || node.type === "DoWhileStatement") {
      const r = classifyWhile(node, context.sizeSymbol);
      kind = r.kind;
      reason = r.reason;
    } else {
      // ForOfStatement / ForInStatement: over iterable, assume linear in size
      kind = context.sizeSymbol ? "linear" : "unknown";
      reason = node.type === "ForOfStatement" ? "for-of (assume linear)" : "for-in (assume linear)";
    }
    loops.push({
      type: getLoopType(node),
      boundKind: kind,
      nestDepth,
      reason,
    });
    loopStack.push(1);
  }

  // Recurse into body (for loops) or body.body (for BlockStatement)
  const body = node.body as WalkNode | WalkNode[] | undefined;
  if (body) {
    if (Array.isArray(body)) {
      for (const child of body) visit(child, context, loopStack, loops);
    } else if (body && typeof body === "object" && body.type) {
      visit(body, context, loopStack, loops);
    }
  }

  if (loopTypes.includes(node.type)) loopStack.pop();
  context.depth--;
  context.depth--;
}

/**
 * Detect all loops in the AST and classify their bounds. Respects maxNodes and maxDepth.
 */
export function detectLoops(
  ast: Program,
  context: LoopContext
): { loops: LoopInfo[]; warnings: string[] } {
  const loops: LoopInfo[] = [];
  const warnings: string[] = [];
  const loopStack: number[] = [];
  context.nodeCount = 0;
  context.depth = 0;
  context.limitHit = false;

  const program = ast as WalkNode;
  if (program.body) {
    for (const node of program.body as WalkNode[]) {
      visit(node, context, loopStack, loops);
      if (context.limitHit) break;
    }
  }

  if (context.limitHit) {
    warnings.push("Hit maxNodes or maxDepth during loop detection");
  }
  for (const l of loops) {
    if (l.boundKind === "unknown") {
      warnings.push(`Unknown loop bound: ${l.reason}`);
    }
  }
  return { loops, warnings };
}
