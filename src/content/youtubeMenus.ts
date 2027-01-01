import { settings } from './currentSettings';

const MENUS = {
  chapters: '#movie_player .ytp-chapter-title',
  transcript: 'ytd-video-description-transcript-section-renderer button',
};

const OPEN_PANELS = 'ytd-engagement-panel-section-list-renderer[visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"]:not([target-id="engagement-panel-ads"])';
const PANEL_OPENS_MS = 600;

const openPanels = () => [...document.querySelectorAll(OPEN_PANELS)];

type ReplacedMenu = keyof typeof MENUS;

interface MenuActions {
  open: (menu: ReplacedMenu) => boolean;
  makeRoom: () => void;
}

function whenPanelOpens(run: () => void): void {
  const before = openPanels();
  setTimeout(() => {
    if (openPanels().some(panel => !before.includes(panel))) run();
  }, PANEL_OPENS_MS);
}

export function onYouTubeMenu({ open, makeRoom }: MenuActions): void {
  document.addEventListener('click', event => {
    const { enabled, replaceMenus } = settings();
    if (!event.isTrusted || !enabled || document.fullscreenElement) return;
    const { target } = event;
    if (target instanceof Element && target.closest('.ebutia-panel')) return;
    const menu = (['chapters', 'transcript'] as const).find(name => target instanceof Element && target.closest(MENUS[name]));
    if (!menu) return whenPanelOpens(makeRoom);
    if (!replaceMenus) return makeRoom();
    if (!open(menu)) return;
    event.preventDefault();
    event.stopPropagation();
  }, true);
}
