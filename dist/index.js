"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var index_exports = {};
__export(index_exports, {
  analyze: () => analyze
});
module.exports = __toCommonJS(index_exports);

// src/parser/parser.ts
var acorn = __toESM(require("acorn"));
var ACORN_OPTIONS = {
  ecmaVersion: "latest",
  sourceType: "module"
};
function getSource(sourceOrFn) {
  if (typeof sourceOrFn === "function") {
    return sourceOrFn.toString();
  }
  return sourceOrFn;
}
function parse2(source) {
  try {
    const ast = acorn.parse(source, ACORN_OPTIONS);
    return { ast, source };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const loc = err && typeof err === "object" && "pos" in err && typeof err.pos === "number" ? locationFromOffset(source, err.pos) : void 0;
    return { error: message, loc };
  }
}
function locationFromOffset(source, offset) {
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

// src/rules/cost.ts
var COST_CONSTANT = { tag: "constant" };
var COST_LOG = { tag: "log" };
var COST_LINEAR = { tag: "linear" };
var COST_NLOG = { tag: "nlogn" };
var COST_UNKNOWN = { tag: "unknown" };
function costPolynomial(exponent) {
  return { tag: "polynomial", exponent };
}
function costOrder(a, b) {
  const rank = (c) => {
    switch (c.tag) {
      case "constant":
        return 0;
      case "log":
        return 1;
      case "linear":
        return 2;
      case "nlogn":
        return 3;
      case "polynomial":
        return 4 + (c.exponent ?? 2) / 10;
      case "unknown":
        return 10;
      default:
        return 10;
    }
  };
  const ra = rank(a);
  const rb = rank(b);
  if (ra !== rb) return ra - rb;
  if (a.tag === "polynomial" && b.tag === "polynomial") {
    return (a.exponent ?? 0) - (b.exponent ?? 0);
  }
  return 0;
}
function addCosts(a, b) {
  if (a.tag === "unknown" || b.tag === "unknown") return COST_UNKNOWN;
  return costOrder(a, b) >= 0 ? a : b;
}
function multiplyCosts(a, b) {
  if (a.tag === "unknown" || b.tag === "unknown") return COST_UNKNOWN;
  if (a.tag === "constant") return b;
  if (b.tag === "constant") return a;
  if (a.tag === "log" && b.tag === "log") return COST_LOG;
  if (a.tag === "log" && b.tag === "linear") return COST_NLOG;
  if (a.tag === "linear" && b.tag === "log") return COST_NLOG;
  if (a.tag === "linear" && b.tag === "linear") return costPolynomial(2);
  if (a.tag === "linear" && b.tag === "nlogn") return costPolynomial(2);
  if (a.tag === "nlogn" && b.tag === "linear") return costPolynomial(2);
  if (a.tag === "nlogn" && b.tag === "nlogn") return costPolynomial(2);
  if (a.tag === "polynomial" && b.tag === "polynomial") {
    const ka = a.exponent ?? 1;
    const kb = b.exponent ?? 1;
    return costPolynomial(ka + kb);
  }
  if (a.tag === "polynomial") {
    const ka = a.exponent ?? 1;
    if (b.tag === "linear") return costPolynomial(ka + 1);
    if (b.tag === "log") return costPolynomial(ka);
  }
  if (b.tag === "polynomial") {
    const kb = b.exponent ?? 1;
    if (a.tag === "linear") return costPolynomial(kb + 1);
    if (a.tag === "log") return costPolynomial(kb);
  }
  return COST_UNKNOWN;
}
function dominantCost(costs) {
  if (costs.length === 0) return COST_CONSTANT;
  return costs.reduce((acc, c) => costOrder(acc, c) >= 0 ? acc : c);
}
function minCost(costs) {
  if (costs.length === 0) return COST_CONSTANT;
  return costs.reduce((acc, c) => costOrder(acc, c) <= 0 ? acc : c);
}
function costToBigO(cost) {
  switch (cost.tag) {
    case "constant":
      return "O(1)";
    case "log":
      return "O(log n)";
    case "linear":
      return "O(n)";
    case "nlogn":
      return "O(n log n)";
    case "polynomial":
      if (cost.exponent === 2) return "O(n^2)";
      if (cost.exponent === 3) return "O(n^3)";
      if (cost.exponent !== void 0 && cost.exponent >= 1) return "O(n^k)";
      return "O(n^2)";
    case "unknown":
    default:
      return "unknown";
  }
}

// src/rules/size-symbol.ts
var walk = __toESM(require("acorn-walk"));
function findSizeSymbol(ast) {
  const paramCandidates = [];
  const lengthUsageCount = {};
  let firstParam = null;
  walk.simple(ast, {
    FunctionDeclaration(node) {
      const params = node.params;
      if (params?.length && firstParam === null) {
        const p = params[0];
        if (p?.type === "Identifier" && typeof p.name === "string") {
          firstParam = p.name;
          paramCandidates.push(p.name);
        }
      }
    },
    FunctionExpression(node) {
      const params = node.params;
      if (params?.length && firstParam === null) {
        const p = params[0];
        if (p?.type === "Identifier" && typeof p.name === "string") {
          firstParam = p.name;
          paramCandidates.push(p.name);
        }
      }
    },
    ArrowFunctionExpression(node) {
      const params = node.params;
      if (params?.length && firstParam === null) {
        const p = params[0];
        if (p?.type === "Identifier" && typeof p.name === "string") {
          firstParam = p.name;
          paramCandidates.push(p.name);
        }
      }
    },
    MemberExpression(node) {
      const prop = node.property;
      if (prop?.type === "Identifier" && prop.name === "length") {
        const obj = node.object;
        if (obj.type === "Identifier" && typeof obj.name === "string") {
          const key = obj.name + ".length";
          lengthUsageCount[key] = (lengthUsageCount[key] ?? 0) + 1;
        }
      }
    }
  });
  const paramUsageCount = {};
  for (const name of paramCandidates) {
    paramUsageCount[name] = 0;
  }
  walk.simple(ast, {
    Identifier(node) {
      const name = node.name;
      if (name && name in paramUsageCount) {
        paramUsageCount[name]++;
      }
    }
  });
  const allCandidates = [];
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
    if (firstParam !== null && a.key === firstParam) return -1;
    if (firstParam !== null && b.key === firstParam) return 1;
    return 0;
  });
  const chosen = allCandidates[0];
  return {
    sizeSymbol: chosen.key,
    reason: `most-used size candidate: ${chosen.key} (${chosen.count} usages)`
  };
}

// src/rules/loops.ts
function classifyFor(node, sizeSymbol) {
  const test = node.test;
  const update = node.update;
  const init = node.init;
  if (!sizeSymbol) {
    return { kind: "unknown", reason: "no size symbol" };
  }
  const testRightMatchesSize = (right) => {
    if (!sizeSymbol) return false;
    if (right.type === "Identifier" && right.name === sizeSymbol) return true;
    if (right.type === "MemberExpression") {
      const obj = right.object;
      const prop = right.property;
      if (obj.type === "Identifier" && prop.type === "Identifier" && prop.name === "length") {
        const key = obj.name + ".length";
        if (key === sizeSymbol) return true;
        if (obj.name === sizeSymbol) return true;
      }
    }
    return false;
  };
  if (update) {
    if (update.type === "UpdateExpression" && update.operator === "++") {
      if (test?.type === "BinaryExpression") {
        const left = test.left;
        const right = test.right;
        const op = test.operator;
        if ((op === "<" || op === "<=") && testRightMatchesSize(right)) {
          return { kind: "linear", reason: `loop bound i < ${sizeSymbol} with i++` };
        }
        if ((op === "<" || op === "<=") && left.type === "Identifier" && left.name === sizeSymbol) {
          return { kind: "linear", reason: `loop bound ${sizeSymbol} with increment` };
        }
      }
    }
    if (update.type === "AssignmentExpression") {
      const op = update.operator;
      const right = update.right;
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
  return { kind: "unknown", reason: "unrecognized for loop bound" };
}
function classifyWhile(node, sizeSymbol) {
  const test = node.test;
  if (!sizeSymbol || !test) return { kind: "unknown", reason: "no size symbol or test" };
  if (test.type === "BinaryExpression") {
    const left = test.left;
    const right = test.right;
    const op = test.operator;
    if ((op === ">" || op === ">=") && (left.type === "Identifier" && left.name === sizeSymbol) && (right?.type === "Literal" && (right.value === 1 || right.value === 0))) {
      return { kind: "log", reason: `while ${sizeSymbol} > 1 (assume halving in body)` };
    }
    if ((op === "<" || op === "<=") && (right.type === "Identifier" && right.name === sizeSymbol)) {
      return { kind: "linear", reason: `while i < ${sizeSymbol} (assume increment in body)` };
    }
  }
  return { kind: "unknown", reason: "unrecognized while condition" };
}
function getLoopType(node) {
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
      return node.type;
  }
}
function visit(node, context, loopStack, loops) {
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
    let kind;
    let reason;
    if (node.type === "ForStatement") {
      const r = classifyFor(node, context.sizeSymbol);
      kind = r.kind;
      reason = r.reason;
    } else if (node.type === "WhileStatement" || node.type === "DoWhileStatement") {
      const r = classifyWhile(node, context.sizeSymbol);
      kind = r.kind;
      reason = r.reason;
    } else {
      kind = context.sizeSymbol ? "linear" : "unknown";
      reason = node.type === "ForOfStatement" ? "for-of (assume linear)" : "for-in (assume linear)";
    }
    loops.push({
      type: getLoopType(node),
      boundKind: kind,
      nestDepth,
      reason
    });
    loopStack.push(1);
  }
  const body = node.body;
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
function detectLoops(ast, context) {
  const loops = [];
  const warnings = [];
  const loopStack = [];
  context.nodeCount = 0;
  context.depth = 0;
  context.limitHit = false;
  const program = ast;
  if (program.body) {
    for (const node of program.body) {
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

// src/rules/recursion.ts
function classifyRecursionArgument(arg, sizeSymbol) {
  if (!sizeSymbol) return "unknown";
  if (arg.type === "BinaryExpression") {
    const left = arg.left;
    const right = arg.right;
    const op = arg.operator;
    const leftName = left.type === "Identifier" ? left.name : "";
    const rightName = right.type === "Identifier" ? right.name : "";
    const rightVal = right.type === "Literal" ? right.value : void 0;
    if ((op === "-" || op === "+") && (leftName === sizeSymbol || rightName === sizeSymbol) && (rightVal === 1 || right.type === "Literal" && right.value === 1)) {
      return "linear";
    }
    if (op === "/" && (leftName === sizeSymbol || left.name === sizeSymbol) && rightVal === 2) {
      return "log";
    }
  }
  if (arg.type === "CallExpression") {
    const callee = arg.callee;
    const args = arg.arguments;
    if (callee.type === "MemberExpression" && callee.object.type === "Identifier" && callee.object.name === "Math" && callee.property.name === "floor" && args.length === 1) {
      const inner = args[0];
      if (inner.type === "BinaryExpression" && inner.operator === "/") {
        const left = inner.left;
        if (left.type === "Identifier" && left.name === sizeSymbol) return "log";
      }
    }
  }
  if (arg.type === "BinaryExpression") {
    const op = arg.operator;
    const left = arg.left;
    if (op === ">>" && left.type === "Identifier" && left.name === sizeSymbol) {
      const right = arg.right;
      if (right.type === "Literal" && right.value === 1) return "log";
    }
  }
  return "unknown";
}
function getFunctionName(node) {
  if (node.type === "FunctionDeclaration" && node.id && node.id.type === "Identifier") {
    return node.id.name;
  }
  if (node.type === "FunctionExpression" && node.id && node.id.type === "Identifier") {
    return node.id.name;
  }
  return null;
}
function walkRecursion(node, sizeSymbol, currentFunctionName, recursion, warnings) {
  if (node.type === "FunctionDeclaration" || node.type === "FunctionExpression") {
    const name = getFunctionName(node);
    const body = node.body;
    if (body) {
      const childName = name ?? currentFunctionName;
      if (body.type === "BlockStatement" && Array.isArray(body.body)) {
        for (const stmt of body.body) {
          walkRecursion(stmt, sizeSymbol, childName, recursion, warnings);
        }
      } else {
        walkRecursion(body, sizeSymbol, childName, recursion, warnings);
      }
    }
    return;
  }
  if (node.type === "CallExpression") {
    const callee = node.callee;
    const args = node.arguments;
    const calledName = callee.type === "Identifier" ? callee.name : null;
    if (calledName && currentFunctionName && calledName === currentFunctionName) {
      const pattern = args.length === 1 ? classifyRecursionArgument(args[0], sizeSymbol) : "unknown";
      const reason = pattern === "linear" ? `recursive call ${calledName}(n-1 or n+1)` : pattern === "log" ? `recursive call ${calledName}(n/2)` : `recursive call ${calledName}(...) (unrecognized argument)`;
      recursion.push({ pattern, reason });
      if (pattern === "unknown") {
        warnings.push(`Unrecognized recursion argument pattern: ${calledName}(...)`);
      }
    }
  }
  for (const key of Object.keys(node)) {
    const val = node[key];
    if (val && typeof val === "object" && !Array.isArray(val) && "type" in val) {
      walkRecursion(val, sizeSymbol, currentFunctionName, recursion, warnings);
    } else if (Array.isArray(val)) {
      for (const item of val) {
        if (item && typeof item === "object" && "type" in item) {
          walkRecursion(item, sizeSymbol, currentFunctionName, recursion, warnings);
        }
      }
    }
  }
}
function detectRecursion(ast, sizeSymbol) {
  const recursion = [];
  const warnings = [];
  const program = ast;
  if (program.body) {
    for (const node of program.body) {
      walkRecursion(node, sizeSymbol, null, recursion, warnings);
    }
  }
  return { recursion, warnings };
}

// src/rules/catalog.ts
var RULE_IDS = {
  SIZE_SYMBOL: "size-symbol",
  LOOPS: "loops",
  RECURSION: "recursion"
};
var RULE_DESCRIPTIONS = {
  [RULE_IDS.SIZE_SYMBOL]: "Identify primary size symbol from first parameter or .length usages",
  [RULE_IDS.LOOPS]: "Detect and classify loops (for/while/do/forOf/forIn) and bound kind (linear/log/unknown)",
  [RULE_IDS.RECURSION]: "Detect direct self-calls and classify recursion argument (n-1 \u2192 linear, n/2 \u2192 log)"
};

// src/structure/structure-analyzer.ts
function loopBoundToCost(boundKind) {
  switch (boundKind) {
    case "linear":
      return COST_LINEAR;
    case "log":
      return COST_LOG;
    default:
      return COST_UNKNOWN;
  }
}
function computeLoopCost(loops) {
  if (loops.length === 0) return COST_CONSTANT;
  const byDepth = /* @__PURE__ */ new Map();
  for (const l of loops) {
    const cost = loopBoundToCost(l.boundKind);
    if (!byDepth.has(l.nestDepth)) byDepth.set(l.nestDepth, []);
    byDepth.get(l.nestDepth).push(cost);
  }
  const depths = Array.from(byDepth.keys()).sort((a, b) => a - b);
  let total = COST_CONSTANT;
  for (const d of depths) {
    const costs = byDepth.get(d);
    const atDepth = costs.length === 1 ? costs[0] : costs.reduce(addCosts);
    total = total.tag === "constant" ? atDepth : multiplyCosts(total, atDepth);
  }
  return total;
}
function recursionToCost(pattern) {
  switch (pattern) {
    case "linear":
      return COST_LINEAR;
    case "log":
      return COST_LOG;
    default:
      return COST_UNKNOWN;
  }
}
function computeRecursionCost(recursion) {
  if (recursion.length === 0) return null;
  const costs = recursion.map((r) => recursionToCost(r.pattern));
  const hasUnknown = costs.some((c) => c.tag === "unknown");
  if (hasUnknown) return COST_UNKNOWN;
  return costs.reduce((a, b) => a.tag === "linear" || b.tag === "linear" ? COST_LINEAR : a);
}
function analyzeStructure(ast, options) {
  const warnings = [];
  const { maxNodes, maxDepth } = options;
  const { sizeSymbol, reason: sizeReason } = findSizeSymbol(ast);
  const loopContext = {
    sizeSymbol,
    maxNodes,
    maxDepth,
    nodeCount: 0,
    depth: 0,
    limitHit: false
  };
  const { loops, warnings: loopWarnings } = detectLoops(ast, loopContext);
  warnings.push(...loopWarnings);
  const analyzedNodes = loopContext.nodeCount;
  const { recursion, warnings: recWarnings } = detectRecursion(ast, sizeSymbol);
  warnings.push(...recWarnings);
  const loopCost = computeLoopCost(loops);
  const recCost = computeRecursionCost(recursion);
  const totalCost = recCost !== null ? dominantCost([loopCost, recCost]) : loopCost;
  const reasons = [];
  if (sizeSymbol) reasons.push(sizeReason);
  for (const l of loops) reasons.push(l.reason);
  for (const r of recursion) reasons.push(r.reason);
  if (reasons.length === 0) reasons.push("no loops or recursion");
  const paths = [{ cost: totalCost, reasons }];
  return {
    sizeSymbol,
    loops,
    recursion,
    paths,
    totalCost,
    warnings,
    analyzedNodes,
    callsUnknown: []
    // TODO: collect unknown call names inside loops if needed
  };
}

// src/analyzer/complexity-analyzer.ts
var CONFIDENCE_PENALTY = {
  unknownBound: 0.2,
  noSizeSymbol: 0.3,
  limitHit: 0.4,
  callsUnknown: 0.1
};
function computeConfidence(structure, complexity) {
  let c = 1;
  const hasUnknownBound = structure.loops.some((l) => l.boundKind === "unknown");
  if (hasUnknownBound) c -= CONFIDENCE_PENALTY.unknownBound;
  if (!structure.sizeSymbol) c -= CONFIDENCE_PENALTY.noSizeSymbol;
  if (structure.warnings.some((w) => w.includes("maxNodes") || w.includes("maxDepth"))) {
    c -= CONFIDENCE_PENALTY.limitHit;
  }
  if (structure.callsUnknown.length > 0) {
    c -= CONFIDENCE_PENALTY.callsUnknown * Math.min(structure.callsUnknown.length, 3);
  }
  c = Math.max(0, Math.min(1, c));
  if (complexity === "unknown") {
    c = Math.min(c, 0.5);
  }
  return c;
}
function buildBasis(structure) {
  const basis = [];
  if (structure.paths.length > 0) {
    basis.push(...structure.paths[0].reasons);
  }
  return basis;
}
function analyzeComplexity(structure, options) {
  const { mode, assumeCost } = options;
  const paths = structure.paths;
  if (paths.length === 0) {
    return {
      complexity: "unknown",
      confidence: 0.5,
      basis: ["no cost path"],
      modeResult: void 0
    };
  }
  const worstCost = dominantCost(paths.map((p) => p.cost));
  const bestCost = minCost(paths.map((p) => p.cost));
  const complexityWorst = costToBigO(worstCost);
  const complexityBest = costToBigO(bestCost);
  const basis = buildBasis(structure);
  let complexity;
  let confidence;
  if (mode === "both") {
    confidence = Math.min(
      computeConfidence(structure, complexityWorst),
      computeConfidence(structure, complexityBest)
    );
    return {
      complexity: complexityWorst,
      confidence,
      basis,
      modeResult: {
        best: {
          complexity: complexityBest,
          confidence: computeConfidence(structure, complexityBest),
          basis
        },
        worst: {
          complexity: complexityWorst,
          confidence: computeConfidence(structure, complexityWorst),
          basis
        }
      }
    };
  }
  if (mode === "best") {
    complexity = complexityBest;
  } else {
    complexity = complexityWorst;
  }
  confidence = computeConfidence(structure, complexity);
  return {
    complexity,
    confidence,
    basis,
    modeResult: void 0
  };
}

// src/reporter/reporter.ts
function buildDetails(structure, options, analyzerResult) {
  const loopSummary = {
    count: structure.loops.length,
    maxNestDepth: structure.loops.length ? Math.max(...structure.loops.map((l) => l.nestDepth)) : 0,
    boundKinds: [...new Set(structure.loops.map((l) => l.boundKind))]
  };
  const recursionSummary = {
    patterns: structure.recursion.map((r) => r.pattern),
    count: structure.recursion.length
  };
  const details = {
    sizeSymbol: structure.sizeSymbol,
    loopSummary,
    recursionSummary,
    callsUnknown: structure.callsUnknown,
    analyzedNodes: structure.analyzedNodes
  };
  if (analyzerResult.modeResult) {
    details.modeResult = analyzerResult.modeResult;
  }
  if (options.debug) {
    details.structureSummary = {
      loops: structure.loops,
      recursion: structure.recursion,
      paths: structure.paths
    };
  }
  return details;
}
function createReport(analyzerResult, structure, options, parseWarning) {
  const warnings = [...structure.warnings];
  if (parseWarning) warnings.unshift(parseWarning);
  const details = buildDetails(structure, options, analyzerResult);
  return {
    complexity: analyzerResult.complexity,
    confidence: analyzerResult.confidence,
    basis: analyzerResult.basis,
    warnings,
    details
  };
}
function createParseErrorReport(parseError, loc) {
  const warning = loc ? `Parse error at line ${loc.line}, column ${loc.column}: ${parseError}` : `Parse error: ${parseError}`;
  return {
    complexity: "unknown",
    confidence: 0,
    basis: [],
    warnings: [warning],
    details: {
      sizeSymbol: null,
      loopSummary: { count: 0, maxNestDepth: 0, boundKinds: [] },
      recursionSummary: { patterns: [], count: 0 },
      callsUnknown: [],
      analyzedNodes: 0
    }
  };
}

// src/types/options.ts
var DEFAULT_OPTIONS = {
  mode: "worst",
  maxNodes: 5e4,
  maxDepth: 200,
  assumeCost: {},
  debug: false
};

// src/index.ts
function normalizeOptions(options) {
  return {
    ...DEFAULT_OPTIONS,
    ...options,
    assumeCost: { ...DEFAULT_OPTIONS.assumeCost, ...options?.assumeCost }
  };
}
function analyze(sourceOrFn, options) {
  const opts = normalizeOptions(options);
  const source = getSource(sourceOrFn);
  const parseResult = parse2(source);
  if ("error" in parseResult) {
    return createParseErrorReport(parseResult.error, parseResult.loc);
  }
  const structure = analyzeStructure(parseResult.ast, opts);
  const analyzerResult = analyzeComplexity(structure, opts);
  return createReport(analyzerResult, structure, opts);
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  analyze
});
//# sourceMappingURL=index.js.map