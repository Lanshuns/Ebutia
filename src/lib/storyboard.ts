interface Frame {
  url: string;
  width: number;
  height: number;
  left: number;
  top: number;
}

export function storyboardFrame(spec: string, seconds: number): Frame | undefined {
  const [template, ...levels] = spec.split('|');
  const level = levels.length - 1;
  const [width, height, count, columns, rows, interval, name, signature] = levels[level]?.split('#') ?? [];
  if (!signature || !Number(interval)) return undefined;

  const perSheet = Number(columns) * Number(rows);
  const index = Math.min(Math.floor((seconds * 1000) / Number(interval)), Number(count) - 1);
  const place = index % perSheet;
  const sheet = name.replace('$M', String(Math.floor(index / perSheet)));
  return {
    url: `${template.replace('$L', String(level)).replace('$N', sheet)}&sigh=${signature}`,
    width: Number(width),
    height: Number(height),
    left: (place % Number(columns)) * Number(width),
    top: Math.floor(place / Number(columns)) * Number(height),
  };
}
