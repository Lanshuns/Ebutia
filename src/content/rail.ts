import { settings } from './currentSettings';
import { button, el, logo } from './dom';

const RAIL = '#fixed-side-menu';
const RAIL_TABS = `${RAIL} yt-side-rail-view-model [role="tablist"]`;
const FIND_EVERY_MS = 500;
const FIND_TRIES = 60;

interface RailActions {
  open: () => void;
  isCovering: () => boolean;
  leave: () => void;
}

export class RailButton {
  private readonly button = button('ebutia-rail-button', logo(26), () => this.actions.open());
  private findTimer?: ReturnType<typeof setTimeout>;
  private readonly resized = new ResizeObserver(() => this.place());
  private readonly removed = new MutationObserver(() => {
    if (!this.button.isConnected || this.button.hidden || this.button.style.display === 'none') this.attach();
  });

  constructor(private readonly actions: RailActions) {
    this.button.append(el('span', '', 'Ebutia'));
  }

  show(): void {
    this.hide();
    if (settings().enabled && settings().railButton) this.attach();
  }

  hide(): void {
    clearTimeout(this.findTimer);
    this.resized.disconnect();
    this.removed.disconnect();
    this.button.remove();
  }

  private attach(tries = FIND_TRIES): void {
    clearTimeout(this.findTimer);
    const tabs = document.querySelector<HTMLElement>(RAIL_TABS);
    const rail = tabs?.closest<HTMLElement>(RAIL);
    if (!tabs || !rail) {
      if (tries > 0) this.findTimer = setTimeout(() => this.attach(tries - 1), FIND_EVERY_MS);
      return;
    }
    this.button.hidden = false;
    this.button.style.display = '';
    if (this.button.parentElement !== rail) rail.append(this.button);
    this.place();
    this.resized.disconnect();
    this.resized.observe(tabs);
    this.resized.observe(rail);
    tabs.addEventListener('click', this.openTab, true);
    this.removed.disconnect();
    this.removed.observe(rail, { childList: true });
    this.removed.observe(this.button, { attributes: true, attributeFilter: ['style', 'hidden'] });
  }

  private readonly openTab = (event: Event) => {
    if (!this.actions.isCovering()) return;
    const tab = (event.target as Element).closest('label, [role="tab"]');
    const isBehindEbutia = !!tab?.parentElement?.querySelector('[role="tab"][aria-selected="true"]');
    if (isBehindEbutia) {
      event.preventDefault();
      event.stopPropagation();
    }
    this.actions.leave();
  };

  private place(): void {
    const tabs = document.querySelector<HTMLElement>(RAIL_TABS);
    const rail = tabs?.closest<HTMLElement>(RAIL);
    if (!tabs || !rail) return;
    this.button.style.top = `${tabs.offsetHeight}px`;
    this.button.style.right = `${rail.getBoundingClientRect().right - tabs.getBoundingClientRect().right}px`;
    this.button.style.width = `${tabs.offsetWidth}px`;
  }
}
