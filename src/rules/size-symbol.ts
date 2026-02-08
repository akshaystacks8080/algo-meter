import type { Program } from "../parser/parser.js";
import * as walk from "acorn-walk";

/** Minimal AST node for traversal. */
interface WalkNode {
  type: string;
  [key: string]: unknown;
}

export interface SizeSymbolResult {
  sizeSymbol: string | null;
  reason: string;
}

/**
 * Find the primary size symbol: first parameter name or most-used .length expression.
 * Tie-break: prefer first parameter.
 */
export function findSizeSymbol(ast: Program): SizeSymbolResult {
  const paramCandidates: string[] = [];
  const lengthUsageCount: Record<string, number> = {};
  let firstParam: string | null = null;

  walk.simple(ast as WalkNode, {
    FunctionDeclaration(node: WalkNode) {
      const params = node.params as WalkNode[] | undefined;
      if (params?.length && firstParam === null) {
        const p = params[0];
        if (p?.type === "Identifier" && typeof p.name === "string") {
          firstParam = p.name;
          paramCandidates.push(p.name);
        }
      }
    },
    FunctionExpression(node: WalkNode) {
      const params = node.params as WalkNode[] | undefined;
      if (params?.length && firstParam === null) {
        const p = params[0];
        if (p?.type === "Identifier" && typeof p.name === "string") {
          firstParam = p.name;
          paramCandidates.push(p.name);
        }
      }
    },
    ArrowFunctionExpression(node: WalkNode) {
      const params = node.params as WalkNode[] | undefined;
      if (params?.length && firstParam === null) {
        const p = params[0];
        if (p?.type === "Identifier" && typeof p.name === "string") {
          firstParam = p.name;
          paramCandidates.push(p.name);
        }
      }
    },
    MemberExpression(node: WalkNode) {
      const prop = node.property as WalkNode | undefined;
      if (prop?.type === "Identifier" && prop.name === "length") {
        const obj = node.object as WalkNode;
        if (obj.type === "Identifier" && typeof obj.name === "string") {
          const key = obj.name + ".length";
          lengthUsageCount[key] = (lengthUsageCount[key] ?? 0) + 1;
        }
      }
    },
  });

  // Count parameter usages (identifier references) in the AST.
  const paramUsageCount: Record<string, number> = {};
  for (const name of paramCandidates) {
    paramUsageCount[name] = 0;
  }
  walk.simple(ast as WalkNode, {
    Identifier(node: WalkNode) {
      const name = node.name as string | undefined;
      if (name && name in paramUsageCount) {
        paramUsageCount[name]++;
      }
    },
  });

  const allCandidates: { key: string; count: number }[] = [];
  for (const [key, count] of Object.entries(paramUsageCount)) {
    if (count > 0) allCandidates.push({ key, count });
  }
  for (const [key, count] of Object.entries(lengthUsageCount)) {
    allCandidates.push({ key, count });
  }

  if (allCandidates.length === 0) {
    if (firstParam !== null) {
      return { sizeSymbol: firstParam, reason: "first parameter (no usage count)" };
    }
    return { sizeSymbol: null, reason: "no size symbol found" };
  }

  allCandidates.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    // Tie-break: prefer first param.
    if (firstParam !== null && a.key === firstParam) return -1;
    if (firstParam !== null && b.key === firstParam) return 1;
    return 0;
  });

  const chosen = allCandidates[0];
  return {
    sizeSymbol: chosen.key,
    reason: `most-used size candidate: ${chosen.key} (${chosen.count} usages)`,
  };
}
