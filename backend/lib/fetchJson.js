const RETRYABLE = new Set([408, 429, 500, 502, 503, 504]);

const MAX_ATTEMPTS = 3;

const TOTAL_TIMEOUT_MS = 12000;
const RETRY_DELAY_MS = 1000;

export async function fetchJson(url, { headers = {}, timeoutMs = 5000 } = {}) {
  const deadline = Date.now() + TOTAL_TIMEOUT_MS;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const remainingTime = deadline - Date.now();

    if (remainingTime <= 0) {
      const error = new Error("External service request timed out.");
      error.status = 503;
      throw error;
    }

    let response;

    try {
      response = await fetch(url, {
        headers,
        signal: AbortSignal.timeout(Math.min(timeoutMs, deadline - Date.now())),
      });
    } catch (err) {
      if (err instanceof Error && err.name === "TimeoutError") {
        const error = new Error("External service request timed out.");
        error.status = 503;
        throw error;
      }

      const error = new Error("Could not reach external service.", {
        cause: err,
      });
      error.status = 503;
      throw error;
    }

    if (response.ok) {
      return response.json();
    }

    if (!RETRYABLE.has(response.status) || attempt === MAX_ATTEMPTS) {
      throw new Error(
        `${url} responded with status ${response.status} ${response.statusText}`,
      );
    }

    console.warn(
      `Status ${response.status}, attempt ${attempt} of ${MAX_ATTEMPTS}. Trying again in 1 second.`,
    );

    const retryTimeRemaining = deadline - Date.now();

    if (retryTimeRemaining <= 0) {
      const error = new Error("External service request timed out.");
      error.status = 503;
      throw error;
    }

    await new Promise((resolve) =>
      setTimeout(resolve, Math.min(RETRY_DELAY_MS, retryTimeRemaining)),
    );
  }

  throw new Error("Unexpected error");
}
