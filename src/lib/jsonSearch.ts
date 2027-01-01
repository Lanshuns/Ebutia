export function findAll<Found>(value: unknown, key: string, found: Found[] = []): Found[] {
  if (!value || typeof value !== 'object') return found;
  const node = value as Record<string, unknown>;
  if (node[key]) found.push(node[key] as Found);
  for (const child of Object.values(node)) findAll(child, key, found);
  return found;
}

export function findFirst<Found>(value: unknown, key: string, matches: (found: Found) => boolean): Found | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const node = value as Record<string, unknown>;
  if (node[key] && matches(node[key] as Found)) return node[key] as Found;
  for (const child of Object.values(node)) {
    const found = findFirst(child, key, matches);
    if (found) return found;
  }
  return undefined;
}
