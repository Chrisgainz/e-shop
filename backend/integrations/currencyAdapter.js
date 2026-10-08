const BASE_URL = "https://api.frankfurter.dev/v1";

export async function getRates(base = "SEK", symbols = ["SEK", "EUR", "USD"]) {
  const url = new URL(`${BASE_URL}/latest`);

  url.searchParams.set("base", base);
  url.searchParams.set("symbols", symbols.join(","));

  try {
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("Failed to fetch exchange rates");
    }

    const data = await response.json();

    return {
      base: data.base,
      date: data.date,
      rates: data.rates,
    };
  } catch (err) {
    throw new Error("Something went wrong");
  }
}
