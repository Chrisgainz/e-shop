import { parse } from "csv-parse/sync";
import { XMLParser } from "fast-xml-parser";
import { SyntaxValidator } from "fast-xml-validator";

const BASE_URL = process.env.SUPPLIER_API_URL;
const API_KEY = process.env.SUPPLIER_API_KEY;
const TIMEOUT_MS = Number(process.env.SUPPLIER_API_TIMEOUT_MS ?? 5000);
const BRANSCH = process.env.SUPPLIER_BRANSCH ?? "kosttillskott";

const SUPPORTED_FORMATS = ["csv", "xml"];

function parseDecimal(value) {
  const text = String(value ?? "")
    .replace(/\s/g, "")
    .replace(",", ".");
  return text === "" ? NaN : Number(text);
}

function getXmlText(value) {
  if (value && typeof value === "object" && "#text" in value) {
    return value["#text"];
  }

  return value;
}

function parseCsvCatalog(buffer) {
  const text = new TextDecoder("windows-1252").decode(buffer);

  const rows = parse(text, {
    columns: true,
    delimiter: ";",
    skip_empty_lines: true,
    trim: true,
    bom: true,
  });

  return rows.map((row) => ({
    sku: row.artNr?.trim() || undefined,
    ean: row.ean?.trim() || undefined,
    name: row.benamning?.trim() || "",
    category: row.kategori?.trim() || "",
    price: parseDecimal(row.pris),
    priceRaw: row.pris?.trim() || "",
    stock:
      row.lagersaldo?.trim() === "" || row.lagersaldo == null
        ? 0
        : Number(row.lagersaldo),
    variants: row.varianter
      ? row.varianter
          .split("|")
          .map((variant) => variant.trim())
          .filter(Boolean)
      : [],
    updatedAt: row.uppdaterad?.trim() || undefined,
  }));
}

function parseXmlCatalog(buffer) {
  const text = new TextDecoder("utf-8").decode(buffer);

  const validation = SyntaxValidator.validate(text);

  if (validation !== true) {
    console.error("XML validation error:", validation);
    throw new Error("The XML catalogue is not valid.");
  }

  const parser = new XMLParser({
    ignoreAttributes: false,
    parseTagValue: false,
    trimValues: true,
    isArray: (name) => name === "produkt" || name === "variant",
  });

  const xml = parser.parse(text);
  const rows = xml.katalog?.produkt ?? [];

  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error("The XML catalogue contains no products.");
  }

  return rows.map((row) => {
    const variants = row.varianter?.variant ?? [];

    return {
      sku: row["@_artNr"]?.trim() || undefined,
      ean: String(row.ean ?? "").trim() || undefined,
      name: String(row.benamning ?? "").trim(),
      category: String(row.kategori ?? "").trim(),
      price: parseDecimal(getXmlText(row.pris)),
      priceRaw: String(getXmlText(row.pris) ?? "").trim(),
      stock:
        String(row.lagersaldo ?? "").trim() === "" ? 0 : Number(row.lagersaldo),
      variants: (Array.isArray(variants) ? variants : [variants])
        .map((variant) => String(variant).trim())
        .filter(Boolean),
      updatedAt: String(row.uppdaterad ?? "").trim() || undefined,
    };
  });
}

export async function getSupplierCatalog(format) {
  if (!SUPPORTED_FORMATS.includes(format)) {
    throw new Error("Format must be csv or xml.");
  }

  if (!BASE_URL) {
    throw new Error("SUPPLIER_API_URL is not configured.");
  }

  try {
    const baseUrl = BASE_URL.replace(/\/+$/, "");
    const url = new URL(`${baseUrl}/export/products.${format}`);

    url.searchParams.set("bransch", BRANSCH);

    const response = await fetch(url, {
      headers: {
        "X-Api-Key": API_KEY ?? "",
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(
        `Supplier responded with status ${response.status} ${response.statusText}`,
      );
    }

    const buffer = Buffer.from(await response.arrayBuffer());

    if (format === "csv") {
      return parseCsvCatalog(buffer);
    }

    return parseXmlCatalog(buffer);
  } catch (error) {
    if (error.name === "TimeoutError") {
      const timeoutError = new Error("Supplier request timed out.", {
        cause: error,
      });
      timeoutError.status = 503;
      throw timeoutError;
    }

    throw new Error("Could not fetch or parse the supplier catalogue.", {
      cause: error,
    });
  }
}
