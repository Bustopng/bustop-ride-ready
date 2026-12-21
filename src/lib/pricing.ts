// Presentation rules for prices. Money is stored in minor units (kobo for NGN).
export type PricingModel = "fixed" | "hourly" | "starting_from" | "quote";

export function formatMoney(minor: number, currencyCode: string): string {
  const whole = minor % 100 === 0;
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: currencyCode,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(minor / 100);
}

export function priceLabel(input: {
  pricing_model: PricingModel;
  price_minor: number | null;
  currency_code: string;
}): string {
  if (input.pricing_model === "quote" || input.price_minor === null) return "Request a quote";
  const amount = formatMoney(input.price_minor, input.currency_code);
  if (input.pricing_model === "hourly") return `${amount}/hr`;
  if (input.pricing_model === "starting_from") return `From ${amount}`;
  return amount;
}

export function durationLabel(minutes: number | null): string | null {
  if (minutes === null || minutes <= 0) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} hr`;
  return `${h} hr ${m} min`;
}

/** Turns what a provider types ("5,000" or "3500.50") into minor units; null when it isn't a valid amount. */
export function parseMoneyInput(input: string): number | null {
  const raw = input.replace(/[,\s]/g, "");
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(raw)) return null;
  const [whole = "0", fraction = ""] = raw.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

export function minorToInput(minor: number | null): string {
  if (minor === null) return "";
  return minor % 100 === 0 ? String(minor / 100) : (minor / 100).toFixed(2);
}
