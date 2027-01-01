import { patientFetch } from '../lib/patientFetch';

const pageValues = new Map<string, string>();

function pageValue(name: string): string {
  const known = pageValues.get(name);
  if (known) return known;
  const pattern = new RegExp(`"${name}"\\s*:\\s*"([^"]+)"`);
  for (const script of document.scripts) {
    const value = script.textContent?.match(pattern)?.[1];
    if (value) {
      pageValues.set(name, value);
      return value;
    }
  }
  return '';
}

const CLIENTS = {
  ANDROID: () => ({ clientName: 'ANDROID', clientVersion: '20.10.38' }),
  WEB: () => ({ clientName: 'WEB', clientVersion: pageValue('INNERTUBE_CLIENT_VERSION') }),
};

export async function innertube<Answer>(endpoint: string, client: keyof typeof CLIENTS, body: Record<string, unknown>): Promise<Answer | null> {
  const key = pageValue('INNERTUBE_API_KEY');
  const response = await patientFetch(`https://www.youtube.com/youtubei/v1/${endpoint}?key=${encodeURIComponent(key)}`, {
    method: 'POST',
    credentials: 'omit',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, context: { client: CLIENTS[client]() } }),
  });
  return response.ok ? response.json() : null;
}
