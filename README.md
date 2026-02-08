# complexity-proof

Static Big-O inference from JavaScript source (AST-only). **Never executes your code.**

## Install

```bash
npm install complexity-proof
```

## Quick start

```js
import { analyze } from "complexity-proof";

const source = `
  function f(n) {
    for (let i = 0; i < n; i++) {}
  }
`;

const report = analyze(source);
console.log(report.complexity); // "O(n)"
console.log(report.confidence); // 0.8
console.log(report.basis); // ["loop bound i < n with i++"]
```

You can also pass a function; the library uses `fn.toString()` only and never calls it:

```js
const report = analyze(function fib(n) {
    if (n <= 1) return n;
    return fib(n - 1) + fib(n - 2);
});
```

## API

### `analyze(sourceOrFn, options?) => Report`

-   **sourceOrFn**: `string | Function` — JavaScript source or a function (source obtained via `toString()`).
-   **options** (optional):
    -   `mode`: `"worst" | "best" | "both"` — which cost path to report (default `"worst"`).
    -   `maxNodes`: `number` — max AST nodes to visit (default `50_000`).
    -   `maxDepth`: `number` — max nesting depth (default `200`).
    -   `assumeCost`: `Record<string, BigOString>` — assumed cost for known call names.
    -   `debug`: `boolean` — include structure summary in `report.details` (default `false`).

**Returns** `Report`:

-   `complexity`: `"O(1)" | "O(log n)" | "O(n)" | "O(n log n)" | "O(n^2)" | "O(n^3)" | "O(n^k)" | "unknown"`
-   `confidence`: `number` in `[0, 1]`
-   `basis`: string[] — human-readable reasons
-   `warnings`: string[]
-   `details`: `sizeSymbol`, `loopSummary`, `recursionSummary`, `callsUnknown`, `analyzedNodes`, optional `modeResult` (when `mode === "both"`)

## Limitations

-   **Static analysis only**: Complexity is inferred from code structure (loops, recursion). No execution, no timing.
-   **Ambiguity**: When bounds or control flow are unclear, the result may be `"unknown"` with a warning.
-   **Supported patterns**: Simple `for`/`while` bounds (e.g. `i < n`, halving), direct recursion (`n - 1`, `n / 2`). Exotic or obfuscated code may yield `"unknown"`.

See [docs/rules.md](docs/rules.md) for the rule catalog and how complexity is derived.

## License

MIT
