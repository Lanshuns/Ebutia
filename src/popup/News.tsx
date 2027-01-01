import { useEffect, useState } from 'react';
import { loadChangelog, type Release } from '../lib/changelog';
import { t } from '../lib/i18n';
import { PageHeader } from './ui';

function ReleaseNotes({ release, isLatest }: { release: Release; isLatest: boolean }) {
  return (
    <details className="release" open={isLatest}>
      <summary>{release.version}{isLatest && <span className="tag">{t('latest')}</span>}</summary>
      {release.groups.map(group => (
        <section key={group.name}>
          <h3>{group.name}</h3>
          <ul>
            {group.changes.map(change => <li key={change.title}><b>{change.title}</b><p>{change.text}</p></li>)}
          </ul>
        </section>
      ))}
    </details>
  );
}

export default function News({ onBack }: { onBack: () => void }) {
  const [releases, setReleases] = useState<Release[]>([]);
  useEffect(() => { void loadChangelog().then(setReleases); }, []);
  return (
    <div className="page">
      <PageHeader title={t('whatsNew')} onBack={onBack} />
      <main className="news" dir="ltr" lang="en">
        {releases.map((release, index) => <ReleaseNotes key={release.version} release={release} isLatest={index === 0} />)}
      </main>
    </div>
  );
}
