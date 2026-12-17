import { describe, expect, it } from "vitest";
import {
  applyDiscount,
  convert,
  grossProfit,
  markup,
  priceFromMarginPercent,
  priceFromMarkupPercent,
  profitMargin,
  roundMoney,
  splitInstallments,
  sum,
} from "@/lib/money";

describe("money", () => {
  it("avoids floating point errors", () => {
    expect(sum(["0.1", "0.2"]).toString()).toBe("0.3");
    expect(sum(["19.99", "0.01", "80"]).toFixed(2)).toBe("100.00");
  });

  it("distinguishes margin from markup", () => {
    // Cost 800, price 1000 → profit 200, margin 20%, markup 25%.
    expect(grossProfit(1000, 800).toString()).toBe("200");
    expect(profitMargin(1000, 800)!.toString()).toBe("0.2");
    expect(markup(1000, 800)!.toString()).toBe("0.25");
  });

  it("returns null instead of dividing by zero", () => {
    expect(profitMargin(0, 100)).toBeNull();
    expect(markup(100, 0)).toBeNull();
  });

  it("computes prices from markup and margin targets", () => {
    expect(priceFromMarkupPercent(800, 25).toString()).toBe("1000");
    expect(priceFromMarginPercent(800, 20).toString()).toBe("1000");
    expect(() => priceFromMarginPercent(800, 100)).toThrow(RangeError);
  });

  it("applies fixed and percentage discounts without going negative", () => {
    expect(applyDiscount(1000, { kind: "percent", percent: 10 }).toString()).toBe("900");
    expect(applyDiscount(1000, { kind: "fixed", amount: "150.50" }).toString()).toBe("849.5");
    expect(applyDiscount(100, { kind: "fixed", amount: 500 }).toString()).toBe("0");
  });

  it("uses banker's rounding to the currency minor unit", () => {
    expect(roundMoney("2.345", "USD").toString()).toBe("2.34");
    expect(roundMoney("2.355", "USD").toString()).toBe("2.36");
    expect(roundMoney("1234.5", "JPY").toString()).toBe("1234");
  });

  it("converts with a frozen rate snapshot", () => {
    const snap = { from: "USD", to: "ILS", rate: "3.6512", rateDate: "2026-12-01" };
    expect(convert("1250.00", snap).toFixed(2)).toBe("4564.00");
    expect(() => convert(1, { ...snap, rate: 0 })).toThrow(RangeError);
  });

  it("splits installments that add up exactly to the total", () => {
    const parts = splitInstallments("1000", 3);
    expect(parts.map((p) => p.toFixed(2))).toEqual(["333.33", "333.33", "333.34"]);
    expect(sum(parts).toFixed(2)).toBe("1000.00");
    expect(() => splitInstallments(100, 0)).toThrow(RangeError);
  });
});
