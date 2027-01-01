const TRIES = 2;
const TIMEOUT_MS = 20_000;
const RETRY_AFTER_MS = 1000;

export class ConnectionError extends Error {}

function backOnline(): Promise<void> {
  if (navigator.onLine) return Promise.resolve();
  return new Promise(resolve => {
    addEventListener('online', () => resolve(), { once: true });
    setTimeout(resolve, TIMEOUT_MS);
  });
}

export async function patientFetch(url: string | URL, init: RequestInit = {}, timeoutMs = TIMEOUT_MS): Promise<Response> {
  for (let tries = TRIES; tries > 0; tries--) {
    await backOnline();
    const response = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) }).catch(() => null);
    if (response && response.status < 500) return response;
    if (tries > 1) await new Promise(resolve => setTimeout(resolve, RETRY_AFTER_MS));
  }
  throw new ConnectionError();
}
