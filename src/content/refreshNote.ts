import { t } from '../lib/i18n';
import { followLook } from './currentSettings';
import { button, el, iconButton } from './dom';

export function showRefreshNote(): void {
  document.querySelector('.ebutia-refresh')?.remove();
  const note = el('div', 'ebutia-refresh',
    el('p', '', t('updated'), iconButton('close', t('close'), () => note.remove())),
    button('ebutia-button', t('refresh'), () => location.reload()));
  note.setAttribute('role', 'alert');
  followLook(note);
  document.body.append(note);
}
