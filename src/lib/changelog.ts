export interface Change {
  title: string;
  text: string;
}

export interface ChangeGroup {
  name: string;
  changes: Change[];
}

export interface Release {
  version: string;
  groups: ChangeGroup[];
}

const CHANGE = /^- \*\*(.+?)\*\* - (.+)$/;

export function parseChangelog(text: string): Release[] {
  const releases: Release[] = [];
  for (const line of text.split('\n')) {
    const change = line.match(CHANGE);
    const release = releases.at(-1);
    if (line.startsWith('## ')) releases.push({ version: line.slice(3).trim(), groups: [] });
    else if (line.startsWith('### ')) release?.groups.push({ name: line.slice(4).trim(), changes: [] });
    else if (change) release?.groups.at(-1)?.changes.push({ title: change[1], text: change[2] });
  }
  return releases;
}

export async function loadChangelog(): Promise<Release[]> {
  const response = await fetch(chrome.runtime.getURL('CHANGELOG.md'));
  return parseChangelog(await response.text());
}
