const defaultExternalServiceTimeoutMs = 8000;

export function getExternalServiceTimeoutMs(): number {
  const value = Number(process.env.EXTERNAL_SERVICE_TIMEOUT_MS);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : defaultExternalServiceTimeoutMs;
}

export async function fetchWithTimeout(input: string | URL, init: RequestInit = {}, label = "External service"): Promise<Response> {
  const timeoutMs = getExternalServiceTimeoutMs();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(input, {
      ...init,
      signal: controller.signal
    });
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error(`${label} timed out after ${timeoutMs}ms.`);
    }

    throw error;
  } finally {
    clearTimeout(timer);
  }
}
