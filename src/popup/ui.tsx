import type { ReactNode } from 'react';
import { t } from '../lib/i18n';

const PATHS = {
  back: 'M15 5l-7 7 7 7',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M13 7a2 2 0 104 0 2 2 0 10-4 0M7 17a2 2 0 104 0 2 2 0 10-4 0',
  power: 'M12 3v9M6.5 6.8a8 8 0 1011 0',
  search: 'M5 11a6 6 0 1012 0 6 6 0 10-12 0M16 16l4 4',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z',
  copy: 'M9 11a2 2 0 012-2h6a2 2 0 012 2v6a2 2 0 01-2 2h-6a2 2 0 01-2-2zM5 15V5h10',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  watched: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM9.2 12a2.8 2.8 0 105.6 0 2.8 2.8 0 10-5.6 0',
  done: 'M3 12a9 9 0 1018 0 9 9 0 10-18 0M8 12.4l2.8 2.8 5.4-5.6',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  send: 'M5 12h13M13 6l6 6-6 6',
};

export function Icon({ name, filled = false }: { name: keyof typeof PATHS; filled?: boolean }) {
  return <svg className={`icon icon-${name}`} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} aria-hidden="true"><path d={PATHS[name]} /></svg>;
}

export function IconButton({ name, label, onClick, filled, disabled }: { name: keyof typeof PATHS; label: string; onClick: () => void; filled?: boolean; disabled?: boolean }) {
  return <button type="button" className="icon-button" title={label} aria-label={label} disabled={disabled} onClick={onClick}><Icon name={name} filled={filled} /></button>;
}

export function PageHeader({ title, onBack, children }: { title: string; onBack: () => void; children?: ReactNode }) {
  return (
    <header className="header">
      <IconButton name="back" label={t('back')} onClick={onBack} />
      <h1 dir="auto">{title}</h1>
      {children}
    </header>
  );
}

export function Group({ title, children }: { title?: string; children: ReactNode }) {
  return <section>{title && <h2 className="group-title">{title}</h2>}<div className="group">{children}</div></section>;
}

interface SelectRowProps<Value extends string> {
  label: string;
  value: Value;
  choices: { value: Value; label: string; hint?: string }[];
  onChange: (value: Value) => void;
  isHighlighted?: boolean;
}

export function SelectRow<Value extends string>({ label, value, choices, onChange, isHighlighted = false }: SelectRowProps<Value>) {
  return (
    <label className={isHighlighted ? 'row highlighted' : 'row'}>
      <span>{label}</span>
      <select autoFocus={isHighlighted} value={value} onChange={event => onChange(event.target.value as Value)}>
        {choices.map(choice => <option key={choice.value} value={choice.value} title={choice.hint}>{choice.label}</option>)}
      </select>
    </label>
  );
}

interface SwitchRowProps {
  label: string;
  note?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  isHighlighted?: boolean;
}

export function SwitchRow({ label, note, checked, onChange, isHighlighted = false }: SwitchRowProps) {
  return (
    <label className={isHighlighted ? 'row highlighted' : 'row'}>
      <span>{label}{note && <small>{note}</small>}</span>
      <input type="checkbox" role="switch" autoFocus={isHighlighted} checked={checked} onChange={event => onChange(event.target.checked)} />
    </label>
  );
}
