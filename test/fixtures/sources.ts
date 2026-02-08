/**
 * Fixture source strings with known complexity. None of these are executed.
 */

export const FIXTURE_O1 = `
function f(n) {
  return 42;
}
`;

export const FIXTURE_O_N = `
function f(n) {
  for (let i = 0; i < n; i++) {}
}
`;

export const FIXTURE_O_N_SQUARED = `
function f(n) {
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {}
  }
}
`;

export const FIXTURE_O_LOG_N = `
function f(n) {
  for (let i = 1; i < n; i *= 2) {}
}
`;

export const FIXTURE_SEQUENTIAL_LOOPS = `
function f(n) {
  for (let i = 0; i < n; i++) {}
  for (let j = 0; j < n; j++) {}
}
`;

export const FIXTURE_AMBIGUOUS_WHILE = `
function f(n) {
  let x = 0;
  while (x) {
    x = 1;
  }
}
`;

export const FIXTURE_RECURSION_LINEAR = `
function f(n) {
  if (n <= 0) return;
  f(n - 1);
}
`;

export const FIXTURE_RECURSION_LOG = `
function f(n) {
  if (n <= 0) return;
  f(Math.floor(n / 2));
}
`;

export const FIXTURE_ARR_LENGTH = `
function f(arr) {
  for (let i = 0; i < arr.length; i++) {}
}
`;
