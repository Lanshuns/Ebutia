type Child = Node | string | false | undefined;

export function el<Tag extends keyof HTMLElementTagNameMap>(tag: Tag, className = '', ...children: Child[]): HTMLElementTagNameMap[Tag] {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...children.filter((child): child is Node | string => !!child));
  return node;
}

export function button(className: string, label: Child, run: () => void): HTMLButtonElement {
  const node = el('button', className, label);
  node.type = 'button';
  node.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    run();
  });
  return node;
}

const ICONS = {
  more: '<circle cx="12" cy="5" r=".8"/><circle cx="12" cy="12" r=".8"/><circle cx="12" cy="19" r=".8"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  send: '<path d="M5 12h13M13 6l6 6-6 6"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6.5A2.5 2.5 0 017.5 4H15"/>',
  again: '<path d="M19.5 12a7.5 7.5 0 11-2.2-5.3L20 9.5M20 4.5v5h-5"/>',
  rule: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  transcript: '<path d="M5 6h14M5 10.7h14M5 15.3h14M5 20h8"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.4l2.8 2.8L16.2 9.6"/>',
  watched: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  dock: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M14 5v14"/>',
};

export function icon(name: keyof typeof ICONS): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('ebutia-icon');
  const parsed = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${ICONS[name]}</svg>`, 'image/svg+xml');
  svg.append(...parsed.documentElement.childNodes);
  return svg;
}

export function iconButton(name: keyof typeof ICONS, label: string, run: () => void): HTMLButtonElement {
  const node = button('ebutia-icon-button', icon(name), run);
  node.title = label;
  node.setAttribute('aria-label', label);
  return node;
}

export function image(src: string, size: number): HTMLImageElement {
  const node = el('img');
  node.src = src;
  node.alt = '';
  node.width = size;
  node.height = size;
  return node;
}

export const logo = (size: number) => image(chrome.runtime.getURL('public/icons/ebutia.png'), size);

interface Choice {
  value: string;
  label: string;
}

export function dropdown(label: string, value: string, choices: Choice[], choose: (value: string) => void): HTMLSelectElement {
  const select = el('select', 'ebutia-select');
  select.setAttribute('aria-label', label);
  select.append(...choices.map(choice => new Option(choice.label, choice.value, false, choice.value === value)));
  select.addEventListener('change', () => choose(select.value));
  return select;
}

export function keepKeysFromYouTube(node: HTMLElement): void {
  for (const type of ['keydown', 'keyup', 'keypress']) node.addEventListener(type, event => event.stopPropagation());
}

export function waitForElement(selector: string, timeoutMs = 10_000): Promise<HTMLElement | null> {
  const existing = document.querySelector<HTMLElement>(selector);
  if (existing) return Promise.resolve(existing);
  return new Promise(resolve => {
    const finish = (found: HTMLElement | null) => {
      observer.disconnect();
      clearTimeout(timer);
      resolve(found);
    };
    const observer = new MutationObserver(() => {
      const found = document.querySelector<HTMLElement>(selector);
      if (found) finish(found);
    });
    const timer = setTimeout(() => finish(null), timeoutMs);
    observer.observe(document.body, { childList: true, subtree: true });
  });
}
