import { HOMEPAGE_URL, isFirefoxBuild } from './stores';
import { getCurrentLocale } from './i18n';

const DATA_PERMISSION = { data_collection: ['technicalAndInteraction'] } as unknown as chrome.permissions.Permissions;

export async function requestDataConsent(): Promise<boolean> {
  if (!isFirefoxBuild) return true;
  return chrome.permissions.request(DATA_PERMISSION).catch(() => true);
}

export async function sendDiagnosticsReport(report: string): Promise<boolean> {
  try {
    const response = await fetch(`${HOMEPAGE_URL}/api/report`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        report,
        version: chrome.runtime.getManifest().version,
        browser: isFirefoxBuild ? 'firefox' : 'chrome',
        lang: getCurrentLocale(),
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
