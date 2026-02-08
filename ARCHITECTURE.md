# complexity-proof — Architecture Specification

## Overview

### Purpose of the system

complexity-proof is a JavaScript library that infers the time complexity (Big-O) of user-supplied code by **reading and analyzing the source only**. It does not execute any user code. It parses the source (e.g., via an AST), analyzes control flow and structure (loops, recursion, nesting), and applies rule-based classification to decide the complexity class. No execution, no timing, no machine learning.

### Target users

-   **Educators**: Teaching Big-O from code structure in algorithms courses, assignments, and grading.
-   **Students**: Checking self-written implementations against expected complexity without running code.
-   **Library authors**: Documenting or asserting complexity guarantees of public APIs.
-   **Code reviewers**: Validating complexity claims in pull requests.

### Design philosophy

-   **No execution**: User code is never run; only source text or AST is read and analyzed.
-   **Determinism**: Same source always yields the same complexity classification.
-   **Reproducibility**: Results are stable across runs and environments; no timing or runtime variation.
-   **Structure-based**: Complexity is inferred from code structure (loops, recursion, nesting), not from observed runtime behavior.
-   **Education-first**: Output is interpretable and suitable for correctness discussion.
-   **No AI/LLM**: All logic is rule-based and transparent; no neural or heuristic black boxes.

---

## System Architecture

### Description of each major component

| Component               | Role                                                                                                                                                           |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Parser**              | Reads source (string or function source) and produces an AST; no execution.                                                                                    |
| **Structure Analyzer**  | Walks the AST to identify loops, recursion, nesting depth, and control-flow structure; derives a "complexity structure" (e.g., loop bounds, recurrence shape). |
| **Complexity Analyzer** | Maps the complexity structure to a Big-O class using deterministic rules (e.g., nested loops → polynomial; single loop → linear); produces confidence.         |
| **Reporter**            | Produces a structured report (inferred complexity, confidence, optional best/worst-case from structure).                                                       |

---

## Core Components

### Parser

-   Accepts source code as a string or the result of `Function.prototype.toString()` (or equivalent).
-   Produces an AST (e.g., via a JavaScript parser such as Acorn, Babel, or similar); no code execution.
-   May normalize or simplify the AST for analysis (e.g., strip irrelevant nodes).
-   Fails explicitly on parse errors; unsupported syntax is reported rather than executed.

### Structure Analyzer

-   Walks the AST to identify complexity-relevant structure: loops (`for`, `while`, `do-while`), recursion (self-calls), nesting depth, and (where detectable) loop bounds or termination conditions.
-   Derives a "complexity structure": e.g., "one loop bounded by input size," "two nested loops over same size," "recursive call with half input."
-   Identifies the size variable (e.g., `array.length`, parameter `n`) used to express complexity.
-   Outputs a representation consumable by the Complexity Analyzer (e.g., loop nest depth, recurrence pattern, or symbolic bound form).
-   Does not execute code; all information is from static structure only.

### Complexity Analyzer

-   Receives the complexity structure from the Structure Analyzer.
-   Applies rule-based mapping from structure to Big-O: e.g., no loops over input size → O(1); one linear loop → O(n); two nested linear loops → O(n²); loop that halves each time → O(log n); recursion with split and combine → recurrence then closed form (e.g., O(n log n)).
-   Produces: chosen complexity class, optional parameters (e.g., exponent), and a confidence score based on how unambiguous the structure is.
-   No curve fitting or runtime data; classification is purely from the structure representation.

### Reporter

-   Consumes the Complexity Analyzer output (and optionally raw structure summary).
-   Produces a single report object (and optionally formatted text or JSON) containing:
    -   Inferred complexity (e.g., "O(n^2)").
    -   Confidence score and interpretation.
    -   Optional summary of the structure that led to the result (e.g., "nested loops over input").
    -   Flags for best-case vs. worst-case when derivable from structure (e.g., early exit vs. full scan).
    -   Warnings (e.g., unsupported construct, ambiguous structure).

---

## Data Flow

1. **Entry**: User provides source code (string or function reference from which source is obtained via `toString()`).
2. **Parse**: Parser reads the source and produces an AST; no execution. Parse errors are returned to the caller.
3. **Structure**: Structure Analyzer walks the AST and produces a complexity structure (loops, recursion, nesting, size variable).
4. **Classify**: Complexity Analyzer maps the structure to a Big-O class using deterministic rules and computes a confidence score.
5. **Report**: Reporter builds the final report from the Analyzer output; the caller receives the report. No user code is executed at any step.

---

## Static Analysis Strategy

### How structure is used to infer complexity

Complexity is inferred from control flow and structure visible in the AST:

-   **Loops**: Loop type and (when statically determinable) bound relative to input size. A single loop that iterates over an input-sized range suggests O(n); two nested such loops suggest O(n²). A loop that halves a bound each time suggests O(log n).
-   **Recursion**: Presence of self-calls and (when detectable) how the recursive argument shrinks (e.g., n − 1 → possibly O(n); n/2 → possibly O(log n) or O(n log n) depending on work per level).
-   **Nesting**: Nested loops multiply; sequential blocks add (dominant term wins for Big-O).
-   **No loops over input**: If no loop or recursion is clearly tied to input size, result may be O(1) or "unknown."

The module does not execute code; all of the above are derived by reading the AST and, where possible, simple symbolic reasoning (e.g., "loop bound is `arr.length`").

### Why static analysis only (no execution)

-   **Safety**: Malicious or buggy code is never run; no risk of infinite loops, I/O, or side effects.
-   **Determinism**: Same source always yields the same analysis; no environment or timing variance.
-   **Portability**: No dependency on runtime behavior; works in any environment that can parse JavaScript.
-   **Education**: Aligns with "reason about the code" rather than "measure and guess"; encourages structural understanding.

### MVP tradeoffs and limitations

-   **Structure-only**: Only what can be inferred from the AST is used; dynamic behavior (e.g., data-dependent branches, runtime type changes) is not observed.
-   **Limited language coverage**: Complex or obfuscated constructs may be unsupported or yield "unknown"; recursion and nested loops have MVP limits.
-   **Best/worst case**: Inferrable only when code structure differs (e.g., early return vs. full loop); not from running with different inputs.
-   **Fixed Big-O set**: Only a predefined set of classes is supported; exotic growth may be approximated to the nearest class.

---

## Size Variable and Input Identification

### How the "size" variable is determined

-   The Structure Analyzer identifies what in the code represents input size (the "n" in Big-O). Common patterns: `array.length`, `string.length`, a parameter (e.g., `n`), or the length of an iterable passed in.
-   Loop bounds and recursion arguments are matched to this size variable when they use the same identifier or property (e.g., `for (let i = 0; i < arr.length; i++)`).
-   If multiple inputs exist (e.g., two arrays), the analyzer may assume a single dominant size, use the first parameter, or report which variable was used; MVP may document a simple convention (e.g., first parameter or first `.length`).

### How many "inputs" are considered

-   No execution means no concrete inputs. Analysis is over the single code path structure; branching is handled by considering all branches (e.g., worst case as the union of costs) or by user hint. MVP may analyze one "main" path or the worst-case structural path only.

---

## Complexity Classification

### Supported Big-O classes

Typical MVP set:

-   O(1)
-   O(log n)
-   O(n)
-   O(n log n)
-   O(n²)
-   O(n³)
-   O(n^k) for a small fixed set of k, or one fitted exponent

Extensions may add O(2^n) or O(sqrt(n)) with appropriate fitting (e.g., log-linear or specialized transforms).

### Classification method

-   Classification is rule-based on the **complexity structure** produced by the Structure Analyzer, not on runtime data.
-   **Rules** (examples): no loop/recursion over size → O(1); one linear loop over size → O(n); two nested linear loops over size → O(n²); loop bound halves each iteration → O(log n); recursion with split (e.g., n/2) and linear work per level → O(n log n); recursion n − 1 with constant work per call → O(n).
-   When multiple patterns apply (e.g., sequential loops), the dominant term is chosen. When structure is ambiguous, the analyzer may return the most conservative (largest) supported class or "unknown" with low confidence.

### Pseudocode for structure-based classification

```
Given: complexity structure S (e.g., loop_nest_depth, recursion_pattern, bound_type per loop)

If S has no loop and no recursion over size:
  Return O(1) with high confidence if no input-sized work; else "unknown"

If S has recursion only:
  Map recurrence pattern to closed form (e.g., T(n) = T(n/2) + O(1) → O(log n)); else "unknown"

If S has loops only:
  depth = loop_nest_depth_over_size
  If any loop has "halving" bound: combine with depth (e.g., one halving loop → O(log n))
  Else: Return O(n^depth) or nearest supported class (e.g., O(n^2) for depth 2)

If S has both loops and recursion: take maximum (dominant) of the two

Return: complexity class, optional exponent, confidence from structure clarity
```

---

## Confidence Scoring

### How confidence is calculated

-   **Structure clarity**: Confidence is high when the structure unambiguously maps to one Big-O class (e.g., exactly two nested loops over the same size variable).
-   **Ambiguity**: Confidence decreases when bounds are unknown (e.g., `while` with complex condition), when multiple patterns could apply, or when unsupported constructs are present.
-   **Coverage**: If the analyzer cannot fully traverse the code (e.g., depth limit, unknown call targets), confidence is reduced.
-   A single scalar (e.g., 0–1) combines these; no runtime or timing data is used.

### Interpretation of confidence values

-   **High (e.g., ≥ 0.8)**: Clear structure (e.g., simple loop nest or recursion with recognizable pattern); reported complexity is likely correct.
-   **Medium (e.g., 0.5–0.8)**: Structure is partially clear but has ambiguous bounds or branches; result is suggestive.
-   **Low (e.g., < 0.5)**: Unsupported or ambiguous structure; the report may indicate "unknown" or a best guess with a recommendation to review manually.

---

## Best-Case vs Worst-Case Behavior

### Detection strategy

-   **From structure only**: No execution means no empirical best/worst runs. Detection is based on code structure: e.g., early return or short-circuit in one branch (best case) vs. full loop in another (worst case).
-   **Branch analysis**: When the Structure Analyzer can distinguish branches (e.g., `if (sorted) return; else { ... full sort ... }`), it may assign different complexity to each path and report best-case vs. worst-case.
-   **MVP**: May report a single "worst-case" complexity (union of all paths) or "structural worst-case" when branch-level analysis is not implemented.

### Reporting format

-   **Single**: One complexity (e.g., worst-case from structure) with optional note "input-dependent behavior not analyzed."
-   **Dual**: When structure allows: "best-case: O(...)" and "worst-case: O(...)" with brief structural explanation (e.g., "early exit" vs. "full scan").

---

## Error Handling & Safety

### No execution of user code

-   User code is **never executed**. There is no risk of infinite loops, I/O, or side effects from the analyzed code. The only execution is the library's own parsing and AST walking.

### Parsing and analysis limits

-   **Parse errors**: Invalid or unsupported syntax is reported as an error; the API returns a structured error (e.g., parse failure, line/column) rather than throwing from executed code.
-   **Analysis depth**: AST traversal may be bounded (e.g., max nesting depth, max nodes) to avoid excessive memory or CPU from malicious or huge inputs; hitting the limit yields a partial result or "unknown" with a warning.
-   **Unsupported constructs**: Dynamic code (e.g., `eval`, `new Function(source)`), native/built-in calls, or complex control flow may be skipped or yield "unknown"; the report should indicate what was not analyzed.

### Side effects

-   **Library only**: The library may read source and build in-memory ASTs; it does not run user code, so user side effects are irrelevant to safety. Documentation should state that only source text (or function source) is read.

---

## Module Boundaries & Folder Structure

### Directory layout

```
complexity-proof/
├── package.json
├── ARCHITECTURE.md
├── src/
│   ├── index.js              # Public API: analyze(source, options) -> report
│   ├── parser/
│   │   └── parser.js         # Source -> AST; no execution
│   ├── structure/
│   │   └── structure-analyzer.js   # AST -> complexity structure
│   ├── analyzer/
│   │   └── complexity-analyzer.js  # Structure -> Big-O class, confidence
│   ├── reporter/
│   │   └── reporter.js       # Analyzer output -> report object
│   └── rules/
│       └── (structure-to-BigO rules and recurrence handling)
├── test/
│   ├── fixtures/             # Source snippets with known complexity
│   ├── parser.test.js
│   ├── structure-analyzer.test.js
│   ├── complexity-analyzer.test.js
│   └── integration.test.js
└── docs/
    └── (user-facing documentation)
```

### Responsibility separation

-   **Public API** (`index.js`): Accepts source (or function for `toString()`), validates options, wires Parser → Structure Analyzer → Complexity Analyzer → Reporter, returns the report. No execution of user code.
-   **parser**: Source → AST only; no execution. Handles parse errors and unsupported syntax.
-   **structure**: Walks AST, produces complexity structure (loops, recursion, size variable). Pure from AST; no I/O or execution.
-   **analyzer**: Pure function from complexity structure and config to { complexity, parameters, confidence } using rule-based classification.
-   **reporter**: Pure function from analyzer output (and optional structure summary) to report object (and optional string/JSON).
-   **rules**: Encodes structure-to–Big-O rules and recurrence patterns; no execution or I/O.

---

## Testing Strategy

### Fixture sources (no execution)

-   **Fixtures**: Source code strings (or functions used only for `toString()`) with known complexity, e.g.:
    -   O(1): code that returns a constant (no loop over input).
    -   O(n): single loop bounded by `arr.length` or `n`.
    -   O(n²): two nested loops over the same size.
    -   O(log n): loop that halves the bound each iteration.
    -   O(n log n): recursion with split and linear work per level (when structure is recognizable).
-   No fixture code is executed; analysis is run on the source only. Expected complexity is asserted against the report.

### Validation approach

-   **Unit tests**: Parser returns AST for valid source and fails cleanly for invalid source; Structure Analyzer produces expected structure for simple loops/recursion; Complexity Analyzer returns expected class for synthetic complexity structures; Reporter output shape is stable.
-   **Integration tests**: End-to-end `analyze(fixtureSource, options)` yields the expected complexity and acceptable confidence for clear-case fixtures, without executing the fixture.
-   **Regression tests**: Add cases when misclassification or unsupported constructs are fixed; lock expected behavior.
-   **Determinism**: Same source analyzed multiple times yields the same report.

---

## Future Extensions (Non-LLM Only)

-   **CLI**: Command-line entry point that accepts a file path or inline source snippet, runs static analysis only, and prints the report (e.g., JSON or human-readable). No execution of user code; no AI.
-   **Visualization**: Optional export of the complexity structure (e.g., loop tree, recursion graph) for educational display or debugging; no runtime plots.
-   **Recursion analysis**: Deeper static analysis of recursion (recurrence extraction from recursive call structure, closed-form mapping); document limitations (tail calls, memoization, indirect recursion).
-   **Space complexity**: Static analysis of allocations and data structure growth (e.g., auxiliary arrays sized by input) to report space complexity class; read-only, no execution.
-   **Custom rules**: Pluggable or configurable structure-to–Big-O rules for course-specific or domain-specific conventions.
-   **Export formats**: Machine-readable report schema (e.g., JSON Schema) for grading pipelines or CI; report may include "no execution" guarantee.

---

_This document describes the architecture of complexity-proof. Implementation details may evolve; the design goals of no execution of user code, read-only static analysis, determinism, and education-focused correctness remain central._
