import { z } from "zod";
import { fetchJson } from "../lib/fetchJson.js";

const BASE_URL = "https://api.frankfurter.dev/v1";

const CACHE_MS = Number(process.env.CURRENCY_CACHE_SECONDS ?? 300) * 1000;

const cache = new Map();

const FrankfurterRates = z.object({
  amount: z.number(),
  base: z.string(),
  date: z.string(),
  rates: z.record(z.string(), z.number().positive()),
});

const CurrencyCode = z.string().regex(/^[A-Z]{3}$/);

export async function getRates(base = "SEK", symbols = ["SEK", "EUR", "USD"]) {
  const parsedBase = CurrencyCode.safeParse(base);

  if (!parsedBase.success) {
    const error = new Error("Invalid base currency code");
    error.status = 400;
    throw error;
  }
  const cacheKey = `${base}:${symbols.join(",")}`;

  const cached = cache.get(cacheKey);

  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const url = new URL(`${BASE_URL}/latest`);

  url.searchParams.set("base", base);
  url.searchParams.set("symbols", symbols.join(","));

  const data = await fetchJson(url.toString());

  const parsed = FrankfurterRates.safeParse(data);

  if (!parsed.success) {
    throw new Error("Frankfurter returned invalid data");
  }

  const value = {
    base: parsed.data.base,
    date: parsed.data.date,
    rates: parsed.data.rates,
  };

  cache.set(cacheKey, {
    value,
    expiresAt: Date.now() + CACHE_MS,
  });

  return value;
}
