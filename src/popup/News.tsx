import { t } from '../lib/i18n';
import { PageHeader } from './ui';

const NEWS = ['panel', 'gemini', 'chapters', 'transcript', 'questions', 'popup'];

export default function News({ onBack }: { onBack: () => void }) {
  return (
    <div className="page">
      <PageHeader title={t('whatsNew')} onBack={onBack} />
      <main>
        <ul className="news">
          {NEWS.map(item => <li key={item}><b>{t(`news_${item}`)}</b><p>{t(`news_${item}_text`)}</p></li>)}
        </ul>
      </main>
    </div>
  );
}
