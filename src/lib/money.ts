import Decimal from "decimal.js";

/**
 * Decimal-safe money helpers. Authoritative totals are computed in PostgreSQL
 * (numeric); these helpers power previews and must give the same answers.
 * Never use JavaScript floats for money.
 */
Decimal.set({ precision: 40, rounding: Decimal.ROUND_HALF_EVEN });

export type MoneyInput = Decimal.Value;
export const CURRENCY_DECIMALS: Record<string, number> = { JPY: 0, KRW: 0 };

export function d(v: MoneyInput): Decimal {
  return new Decimal(v);
}

/** Rounds to the currency's minor unit (banker's rounding). */
export function roundMoney(v: MoneyInput, currency = "ILS"): Decimal {
  const places = CURRENCY_DECIMALS[currency.toUpperCase()] ?? 2;
  return d(v).toDecimalPlaces(places, Decimal.ROUND_HALF_EVEN);
}

export function sum(values: readonly MoneyInput[]): Decimal {
  return values.reduce<Decimal>((acc, v) => acc.plus(v), d(0));
}

/** Gross profit = selling price − cost. */
export function grossProfit(selling: MoneyInput, cost: MoneyInput): Decimal {
  return d(selling).minus(cost);
}

/**
 * Profit margin = profit / selling price (share of revenue that is profit).
 * Returns null when the selling price is zero.
 */
export function profitMargin(selling: MoneyInput, cost: MoneyInput): Decimal | null {
  const s = d(selling);
  if (s.isZero()) return null;
  return grossProfit(s, cost).dividedBy(s);
}

/**
 * Markup = profit / cost (how much was added on top of cost).
 * Returns null when cost is zero.
 */
export function markup(selling: MoneyInput, cost: MoneyInput): Decimal | null {
  const c = d(cost);
  if (c.isZero()) return null;
  return grossProfit(selling, c).dividedBy(c);
}

/** Selling price from cost and a percentage markup (e.g. 15 for 15%). */
export function priceFromMarkupPercent(cost: MoneyInput, percent: MoneyInput): Decimal {
  return d(cost).times(d(percent).dividedBy(100).plus(1));
}

/** Selling price that yields a target margin percentage (< 100). */
export function priceFromMarginPercent(cost: MoneyInput, percent: MoneyInput): Decimal {
  const m = d(percent).dividedBy(100);
  if (m.gte(1)) throw new RangeError("margin must be below 100%");
  return d(cost).dividedBy(d(1).minus(m));
}

export type Discount = { kind: "fixed"; amount: MoneyInput } | { kind: "percent"; percent: MoneyInput };

/** Applies a discount; never goes below zero. */
export function applyDiscount(amount: MoneyInput, discount: Discount): Decimal {
  const base = d(amount);
  const reduced =
    discount.kind === "fixed" ? base.minus(discount.amount) : base.times(d(1).minus(d(discount.percent).dividedBy(100)));
  return Decimal.max(reduced, 0);
}

/** A frozen exchange-rate snapshot stored alongside converted amounts. */
export type RateSnapshot = { from: string; to: string; rate: MoneyInput; rateDate: string };

/** Converts using a stored snapshot (rate = units of `to` per 1 `from`). */
export function convert(amount: MoneyInput, snapshot: RateSnapshot): Decimal {
  const rate = d(snapshot.rate);
  if (rate.lte(0)) throw new RangeError("exchange rate must be positive");
  return roundMoney(d(amount).times(rate), snapshot.to);
}

/**
 * Splits an amount into n installments that add up exactly to the total; the
 * rounding remainder goes to the last installment.
 */
export function splitInstallments(total: MoneyInput, n: number, currency = "ILS"): Decimal[] {
  if (!Number.isInteger(n) || n < 1) throw new RangeError("installments must be a positive integer");
  const t = roundMoney(total, currency);
  const base = roundMoney(t.dividedBy(n).toDecimalPlaces(CURRENCY_DECIMALS[currency] ?? 2, Decimal.ROUND_DOWN), currency);
  const parts = Array.from({ length: n - 1 }, () => base);
  parts.push(t.minus(base.times(n - 1)));
  return parts;
}

export function formatMoney(amount: MoneyInput, currency: string, locale: string): string {
  const places = CURRENCY_DECIMALS[currency.toUpperCase()] ?? 2;
  return new Intl.NumberFormat(locale === "he" ? "he-IL" : "en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: places,
    maximumFractionDigits: places,
  }).format(Number(roundMoney(amount, currency).toFixed(places)));
}
