# Rule catalog

complexity-proof infers Big-O time complexity using **static analysis only**. No code is executed. The following rules are applied in order.

## A. Size symbol detection

-   **First parameter**: The name of the first parameter of the top-level function is a candidate for the size variable (e.g. `n`, `arr`).
-   **`.length` usages**: Member expressions like `arr.length` or `str.length` are candidates.
-   **Choice**: The candidate with the highest usage count is chosen. On tie, the first parameter is preferred.
-   **Output**: A single `sizeSymbol` (e.g. `"n"`, `"arr.length"`) or `null` if none found.

## B. Loop detection and classification

-   **Loop types**: `ForStatement`, `WhileStatement`, `DoWhileStatement`, `ForOfStatement`, `ForInStatement`.
-   **ForStatement**:
    -   **Linear**: Test is `i < n` or `i <= n` (where `n` is the size symbol) and update is `i++` (or equivalent). Also accepts `i < arr.length` when size symbol is `arr` or `arr.length`.
    -   **Log**: Update is `i *= 2`, `n /= 2`, or `n >>= 1` (halving/doubling).
-   **WhileStatement / DoWhileStatement**:
    -   **Linear**: Condition like `i < n` (assumes increment in body).
    -   **Log**: Condition like `n > 1` (assumes halving in body).
    -   Otherwise: **unknown** (adds a warning).
-   **Nested loops**: Costs multiply. **Sequential loops**: Costs add; Big-O uses the dominant term.
-   **ForOfStatement / ForInStatement**: Treated as linear in size when a size symbol is present; otherwise unknown.

## C. Recursion detection (direct only, MVP)

-   **Scope**: Only direct self-calls (callee name equals the containing function name).
-   **Argument patterns**:
    -   `n - 1` or `n + 1` (moving toward base) with a simple base case → **linear** (O(n)).
    -   `n / 2`, `Math.floor(n / 2)`, or `n >> 1` with single recursive call → **log** (O(log n)).
-   **Unrecognized** argument shapes → **unknown** (warning).
-   If both loops and recursion exist, the **dominant** cost is taken.

## D. Confidence scoring

-   **Start**: 1.0.
-   **Penalties**:
    -   Unknown loop bound: −0.2
    -   No size symbol: −0.3
    -   Hit maxNodes/maxDepth: −0.4
    -   Unknown calls inside loops: −0.1 per call (capped).
-   **Clamp**: [0, 1]. If complexity is `"unknown"`, confidence is clamped to ≤ 0.5.

## E. Best-case vs worst-case (structure only)

-   **mode `"worst"`**: Take the maximum cost path (default).
-   **mode `"best"`**: Take the minimum cost path among detected paths.
-   **mode `"both"`**: Report both; `report.details.modeResult` contains `{ best, worst }`.
-   No execution: branches are distinguished only by structure (e.g. early return vs full loop).

## Cost model

-   **Tags**: `constant`, `log`, `linear`, `nlogn`, `polynomial`, `unknown`.
-   **Operations**:
    -   **addCosts(a, b)**: Sequential blocks; returns the dominant (larger) cost.
    -   **multiplyCosts(a, b)**: Nested constructs (e.g. nested loops).
    -   **dominantCost(costs)**: Maximum cost from a list.
-   **Mapping to Big-O**: `costToBigO(cost)` → `"O(1)"`, `"O(log n)"`, `"O(n)"`, `"O(n log n)"`, `"O(n^2)"`, `"O(n^3)"`, `"O(n^k)"`, or `"unknown"`.

## No execution guarantee

This library **never** runs user code. It only reads source (or `Function.prototype.toString()`), parses it, and walks the AST. No `eval`, `Function`, or `vm` is used on the analyzed code.
