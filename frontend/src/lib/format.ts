/**
 * lib/format.ts — shared currency + numeric formatting.
 * Single source of truth for the e₹ (digital rupee / wCBDC-token) display symbol.
 * 1 e₹ = 1 INR — this is a relabeling to reflect the platform's wCBDC settlement
 * model, not a new exchange rate. See Part 3 of the Repo Tokenization technical report.
 */

export const TOKEN_SYMBOL = "e₹";

/** Full amount in crore, e.g. e₹10.00 Cr */
export function fmtCr(n: number, decimals: number = 2): string {
  return `${TOKEN_SYMBOL}${(n / 1e7).toFixed(decimals)} Cr`;
}

/** Full amount in crore, 4 decimal precision — used for ready-leg/interest values where paise-level accuracy matters */
export function fmtCrPrecise(n: number): string {
  return fmtCr(n, 4);
}

/** Absolute rupee amount, Indian digit grouping, no decimals — e.g. e\u201950,00,000 */
export function fmtAbs(n: number): string {
  return `${TOKEN_SYMBOL}${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(n)}`;
}



