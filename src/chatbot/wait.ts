const POLL_MS = 100;

export const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export async function until(isDone: () => boolean, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (!isDone()) {
    if (Date.now() > deadline) return false;
    await wait(POLL_MS);
  }
  return true;
}
