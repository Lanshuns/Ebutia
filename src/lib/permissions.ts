import { isFirefoxBuild } from './stores';

const origins = () => chrome.runtime.getManifest().host_permissions ?? [];

export async function hasHostPermissions(): Promise<boolean> {
  return !isFirefoxBuild || chrome.permissions.contains({ origins: origins() });
}

export function requestHostPermissions(): Promise<boolean> {
  return chrome.permissions.request({ origins: origins() });
}
