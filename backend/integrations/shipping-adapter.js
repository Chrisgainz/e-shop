import { z } from "zod";

const COUNTRY = "SE";
const TIMEOUT_MS = 5000;
const CACHE_MS = 60_000;
const CACHE_MAX_ENTRIES = 500;
const MAX_POINTS = 5;

const FIXED_PRICE_ORE = 5_000;
const FREE_SHIPPING_OVER_ORE = 49_900;

const METHODS = {
  home_delivery: { label: "Home delivery", serviceCode: "17", typeIds: [] },
  service_point: {
    label: "Service point",
    serviceCode: "19",
    typeIds: [24, 25, 54],
  },
  parcel_locker: { label: "Parcel locker", serviceCode: "19", typeIds: [2] },
};

export const SHIPPING_METHODS = Object.keys(METHODS);

export const postalCodeSchema = z
  .string()
  .transform((value) => value.replace(/\s/g, ""))
  .pipe(z.string().regex(/^\d{5}$/, "Invalid postal code"));

const Address = z.object({
  streetName: z.string().nullish(),
  streetNumber: z.string().nullish(),
  postalCode: z.string().nullish(),
  city: z.string().nullish(),
  countryCode: z.string().nullish(),
});

const ServicePoint = z.object({
  servicePointId: z.coerce.string(),
  name: z.string(),
  routeDistance: z.number().nullish(),
  type: z.object({ typeId: z.coerce.number() }),
  visitingAddress: Address,
});

const ServicePointsResponse = z.object({
  servicePointInformationResponse: z.object({
    servicePoints: z.array(ServicePoint).default([]),
  }),
});

const TransitResponse = z.object({
  plannedRoute: z.object({
    estimatedTimeOfArrival: z.string().nullish(),
    complete: z.boolean().nullish(),
  }),
});

class PostNordError extends Error {
  constructor(message, { upstreamStatus, faultCode } = {}) {
    super(message);
    this.name = "PostNordError";
    this.upstreamStatus = upstreamStatus;
    this.faultCode = faultCode;
  }
}

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

// Read lazily: app.js loads dotenv after its imports have been evaluated.
function getConfig() {
  return {
    baseUrl: (process.env.POSTNORD_BASE_URL ?? "").replace(/\/+$/, ""),
    apiKey: process.env.POSTNORD_API_KEY ?? "",
  };
}

function getOrigin() {
  const postalCode = (process.env.POSTNORD_ORIGIN_POSTAL_CODE ?? "").replace(
    /\s/g,
    "",
  );
  const countryCode = (process.env.POSTNORD_ORIGIN_COUNTRY ?? "").trim();

  if (!postalCode || !countryCode) return null;

  return {
    originStreetName: process.env.POSTNORD_ORIGIN_STREET?.trim() || undefined,
    originStreetNumber:
      process.env.POSTNORD_ORIGIN_STREET_NUMBER?.trim() || undefined,
    originPostCode: postalCode,
    originCountryCode: countryCode,
  };
}

// The URL carries the API key, so it is never included in an error message.
async function postNordGet(api, path, params) {
  const { baseUrl, apiKey } = getConfig();

  if (!baseUrl || !apiKey) {
    throw new PostNordError("PostNord is not configured");
  }

  const url = new URL(`${baseUrl}/rest/${api}${path}`);

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }

  url.searchParams.set("apikey", apiKey);

  let response;

  try {
    response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new PostNordError(
      error?.name === "TimeoutError"
        ? `No response from PostNord within ${TIMEOUT_MS} ms`
        : "Could not reach PostNord",
    );
  }

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    throw new PostNordError(`PostNord responded with status ${response.status}`, {
      upstreamStatus: response.status,
      faultCode:
        body?.servicePointInformationResponse?.compositeFault?.faults?.[0]
          ?.faultCode,
    });
  }

  return body;
}

const cache = new Map();

async function cached(key, loader) {
  const hit = cache.get(key);

  if (hit && hit.expiresAt > Date.now()) {
    return hit.value;
  }

  const value = await loader();

  if (cache.size >= CACHE_MAX_ENTRIES) {
    for (const [cacheKey, entry] of cache) {
      if (entry.expiresAt <= Date.now()) cache.delete(cacheKey);
    }

    if (cache.size >= CACHE_MAX_ENTRIES) cache.clear();
  }

  cache.set(key, { value, expiresAt: Date.now() + CACHE_MS });

  return value;
}

function formatAddress(address) {
  const street = [address.streetName, address.streetNumber]
    .filter(Boolean)
    .join(" ");
  const place = [address.postalCode, address.city].filter(Boolean).join(" ");

  return [street, place].filter(Boolean).join(", ");
}

function toPublicPoint(point) {
  return {
    id: point.servicePointId,
    name: point.name,
    typeId: point.type.typeId,
    distanceMeters: point.routeDistance ?? null,
    address: formatAddress(point.visitingAddress),
  };
}

export function getShippingLabel(method) {
  return METHODS[method].label;
}

// Fixed prices until a PostNord price API is available; replace the body to use it.
export async function getShippingPrice(method, subtotalOre) {
  if (!METHODS[method]) {
    throw new Error(`Unknown shipping method: ${method}`);
  }

  return subtotalOre > FREE_SHIPPING_OVER_ORE ? 0 : FIXED_PRICE_ORE;
}

export async function getServicePoints(
  method,
  { postalCode, streetName, streetNumber },
) {
  const { typeIds } = METHODS[method];

  if (typeIds.length === 0) {
    throw new Error(`${method} has no service points`);
  }

  const key = ["points", method, postalCode, streetName, streetNumber].join(
    "|",
  );

  return cached(key, async () => {
    const body = await postNordGet(
      "businesslocation",
      "/v5/servicepoints/nearest/byaddress",
      {
        returnType: "json",
        countryCode: COUNTRY,
        postalCode,
        streetName,
        streetNumber,
        numberOfServicePoints: MAX_POINTS,
        typeId: typeIds.join(","),
        context: "optionalservicepoint",
      },
    );

    return ServicePointsResponse.parse(body)
      .servicePointInformationResponse.servicePoints.filter((point) =>
        typeIds.includes(point.type.typeId),
      )
      .slice(0, MAX_POINTS)
      .map(toPublicPoint);
  });
}

async function getServicePointById(servicePointId) {
  let body;

  try {
    body = await postNordGet("businesslocation", "/v5/servicepoints/ids", {
      returnType: "json",
      countryCode: COUNTRY,
      ids: servicePointId,
    });
  } catch (error) {
    if (error.faultCode === "noServicePointFound") return null;
    throw error;
  }

  const point = ServicePointsResponse.parse(body)
    .servicePointInformationResponse.servicePoints[0];

  return point ? { ...point, requestedId: servicePointId } : null;
}

export async function verifyServicePoint(method, servicePointId) {
  const { typeIds } = METHODS[method];

  let point;

  try {
    point = await getServicePointById(servicePointId);
  } catch (error) {
    console.error("[SHIPPING] Could not verify service point:", error.message);

    throw httpError(
      503,
      "Could not verify the selected pickup location. Choose home delivery or try again later.",
    );
  }

  if (!point || point.servicePointId !== servicePointId) {
    throw httpError(400, "The selected pickup location does not exist");
  }

  const country = point.visitingAddress.countryCode;

  if (country && country !== COUNTRY) {
    throw httpError(400, "The selected pickup location is not in Sweden");
  }

  if (!typeIds.includes(point.type.typeId)) {
    throw httpError(
      400,
      "The selected pickup location does not match the delivery method",
    );
  }

  return {
    id: point.servicePointId,
    country: COUNTRY,
    name: point.name.slice(0, 255),
    address: formatAddress(point.visitingAddress).slice(0, 255),
  };
}

function stockholmNow() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Stockholm",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })
    .format(new Date())
    .replace(" ", "T");
}

function addOneDay(year, month, day) {
  return new Date(Date.UTC(year, month - 1, day + 1))
    .toISOString()
    .slice(0, 10);
}

// Returns an ISO date (YYYY-MM-DD) or null; the estimate is optional.
export async function getDeliveryEstimate(
  method,
  { postalCode, streetName, streetNumber, servicePointId },
) {
  if (method !== "home_delivery" && !servicePointId) return null;

  const key = [
    "eta",
    method,
    postalCode,
    streetName,
    streetNumber,
    servicePointId,
  ].join("|");

  return cached(key, async () => {
    try {
      const origin = getOrigin();

      if (!origin) return null;

      const common = {
        ...origin,
        startTime: stockholmNow(),
        serviceCode: METHODS[method].serviceCode,
      };

      const body =
        method === "home_delivery"
          ? await postNordGet("transport", "/v1/plannedroute/addresstoaddress", {
              ...common,
              destinationStreetName: streetName,
              destinationStreetNumber: streetNumber,
              destinationPostCode: postalCode,
              destinationCountryCode: COUNTRY,
            })
          : await postNordGet("transport", "/v1/plannedroute/addresstolocation", {
              ...common,
              destinationProductionPointId: servicePointId,
              destinationProductionPointType: "servicepoint",
              destinationProductionPointCountryCode: COUNTRY,
            });

      const route = TransitResponse.parse(body).plannedRoute;

      if (route.complete === false) return null;

      const match = route.estimatedTimeOfArrival?.match(
        /^(\d{4})-(\d{2})-(\d{2})/,
      );

      if (!match) return null;

      return addOneDay(Number(match[1]), Number(match[2]), Number(match[3]));
    } catch (error) {
      console.warn("[SHIPPING] No delivery estimate:", error.message);
      return null;
    }
  });
}
