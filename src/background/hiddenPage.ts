import { closeFrame, keepFrame, openFrame, type HiddenFrame } from '../hidden/frames';
import { sendToHiddenPage } from '../lib/messages';

const PAGE = 'src/hidden/index.html';
const RULE_ID = 1;
const LOAD_LIMIT_MS = 60_000;
const hasOwnPage = process.env.BROWSER === 'firefox';

let creating: Promise<void> | undefined;
let ruleTimer: ReturnType<typeof setTimeout> | undefined;

async function allowFraming(hosts: string[]): Promise<void> {
  const rule = {
    id: RULE_ID,
    action: {
      type: 'modifyHeaders',
      responseHeaders: ['x-frame-options', 'content-security-policy'].map(header => ({ header, operation: 'remove' })),
    },
    condition: { requestDomains: hosts, resourceTypes: ['sub_frame'], tabIds: [chrome.tabs.TAB_ID_NONE] },
  } as chrome.declarativeNetRequest.Rule;
  clearTimeout(ruleTimer);
  await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: [RULE_ID], addRules: [rule] });
  ruleTimer = setTimeout(() => void chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: [RULE_ID] }), LOAD_LIMIT_MS);
}

async function createPage(): Promise<void> {
  if (await chrome.offscreen.hasDocument()) return;
  await chrome.offscreen.createDocument({
    url: PAGE,
    reasons: [chrome.offscreen.Reason.IFRAME_SCRIPTING],
    justification: 'Runs Gemini for the summary the user asked for.',
  });
}

function ensurePage(): Promise<void> {
  creating ??= createPage().finally(() => { creating = undefined; });
  return creating;
}

export async function openHiddenFrame(frame: HiddenFrame, hosts: string[], onLoad: (id: string) => void): Promise<void> {
  await allowFraming(hosts);
  if (hasOwnPage) return openFrame(frame, onLoad);
  await ensurePage();
  await sendToHiddenPage('openFrame', frame).catch(async () => {
    await ensurePage();
    await sendToHiddenPage('openFrame', frame);
  });
}

export async function keepHiddenFrame(id: string): Promise<boolean> {
  return hasOwnPage ? keepFrame(id) : sendToHiddenPage('keepFrame', id).catch(() => false);
}

export async function closeHiddenFrame(id: string): Promise<void> {
  if (hasOwnPage) closeFrame(id);
  else await sendToHiddenPage('closeFrame', id).catch(() => undefined);
}
