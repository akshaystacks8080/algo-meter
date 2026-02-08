import type { Program } from "../parser/parser.js";
import type { RecursionInfo, RecursionPattern } from "../types/structure.js";

interface WalkNode {
  type: string;
  [key: string]: unknown;
}

/**
 * Check if the argument of a call is n-1, n+1 (linear) or n/2, Math.floor(n/2), n>>1 (log).
 */
function classifyRecursionArgument(
  arg: WalkNode,
  sizeSymbol: string | null
): RecursionPattern {
  if (!sizeSymbol) return "unknown";
  // BinaryExpression: n - 1, n + 1, n / 2
  if (arg.type === "BinaryExpression") {
    const left = arg.left as WalkNode;
    const right = arg.right as WalkNode;
    const op = arg.operator as string;
    const leftName = left.type === "Identifier" ? (left.name as string) : "";
    const rightName = right.type === "Identifier" ? (right.name as string) : "";
    const rightVal = right.type === "Literal" ? (right.value as number) : undefined;
    if (
      (op === "-" || op === "+") &&
      (leftName === sizeSymbol || rightName === sizeSymbol) &&
      (rightVal === 1 || (right.type === "Literal" && (right as WalkNode).value === 1))
    ) {
      return "linear";
    }
    if (op === "/" && (leftName === sizeSymbol || (left as WalkNode).name === sizeSymbol) && rightVal === 2) {
      return "log";
    }
  }
  // CallExpression: Math.floor(n/2)
  if (arg.type === "CallExpression") {
    const callee = arg.callee as WalkNode;
    const args = arg.arguments as WalkNode[];
    if (
      callee.type === "MemberExpression" &&
      (callee.object as WalkNode).type === "Identifier" &&
      (callee.object as WalkNode).name === "Math" &&
      (callee.property as WalkNode).name === "floor" &&
      args.length === 1
    ) {
      const inner = args[0] as WalkNode;
      if (inner.type === "BinaryExpression" && inner.operator === "/") {
        const left = inner.left as WalkNode;
        if (left.type === "Identifier" && left.name === sizeSymbol) return "log";
      }
    }
  }
  // UnaryExpression or UpdateExpression: n >> 1 might be BinaryExpression with operator '>>'
  if (arg.type === "BinaryExpression") {
    const op = arg.operator as string;
    const left = arg.left as WalkNode;
    if (op === ">>" && left.type === "Identifier" && left.name === sizeSymbol) {
      const right = arg.right as WalkNode;
      if (right.type === "Literal" && right.value === 1) return "log";
    }
  }
  return "unknown";
}

/**
 * Find function name for declarations and expressions.
 */
function getFunctionName(node: WalkNode): string | null {
  if (node.type === "FunctionDeclaration" && node.id && (node.id as WalkNode).type === "Identifier") {
    return (node.id as WalkNode).name as string;
  }
  if (node.type === "FunctionExpression" && node.id && (node.id as WalkNode).type === "Identifier") {
    return (node.id as WalkNode).name as string;
  }
  return null;
}

/**
 * Walk AST and collect direct self-calls (callee name === current function name).
 */
function walkRecursion(
  node: WalkNode,
  sizeSymbol: string | null,
  currentFunctionName: string | null,
  recursion: RecursionInfo[],
  warnings: string[]
): void {
  if (node.type === "FunctionDeclaration" || node.type === "FunctionExpression") {
    const name = getFunctionName(node);
    const body = node.body as WalkNode;
    if (body) {
      const childName = name ?? currentFunctionName;
      if (body.type === "BlockStatement" && Array.isArray(body.body)) {
        for (const stmt of body.body as WalkNode[]) {
          walkRecursion(stmt, sizeSymbol, childName, recursion, warnings);
        }
      } else {
        walkRecursion(body, sizeSymbol, childName, recursion, warnings);
      }
    }
    return;
  }
  if (node.type === "CallExpression") {
    const callee = node.callee as WalkNode;
    const args = node.arguments as WalkNode[];
    const calledName = callee.type === "Identifier" ? (callee.name as string) : null;
    if (calledName && currentFunctionName && calledName === currentFunctionName) {
      const pattern =
        args.length === 1
          ? classifyRecursionArgument(args[0] as WalkNode, sizeSymbol)
          : "unknown";
      const reason =
        pattern === "linear"
          ? `recursive call ${calledName}(n-1 or n+1)`
          : pattern === "log"
            ? `recursive call ${calledName}(n/2)`
            : `recursive call ${calledName}(...) (unrecognized argument)`;
      recursion.push({ pattern, reason });
      if (pattern === "unknown") {
        warnings.push(`Unrecognized recursion argument pattern: ${calledName}(...)`);
      }
    }
  }
  // Recurse into children
  for (const key of Object.keys(node)) {
    const val = (node as Record<string, unknown>)[key];
    if (val && typeof val === "object" && !Array.isArray(val) && "type" in val) {
      walkRecursion(val as WalkNode, sizeSymbol, currentFunctionName, recursion, warnings);
    } else if (Array.isArray(val)) {
      for (const item of val) {
        if (item && typeof item === "object" && "type" in item) {
          walkRecursion(item as WalkNode, sizeSymbol, currentFunctionName, recursion, warnings);
        }
      }
    }
  }
}

/**
 * Detect direct self-calls (recursion) and classify argument pattern.
 */
export function detectRecursion(
  ast: Program,
  sizeSymbol: string | null
): { recursion: RecursionInfo[]; warnings: string[] } {
  const recursion: RecursionInfo[] = [];
  const warnings: string[] = [];
  const program = ast as WalkNode;
  if (program.body) {
    for (const node of program.body as WalkNode[]) {
      walkRecursion(node, sizeSymbol, null, recursion, warnings);
    }
  }
  return { recursion, warnings };
}
