import { useNavigate } from 'react-router-dom';
import { ROUTE_HOME, ROUTE_LIBRARY, ROUTE_SETTINGS } from '../constants';
import { BookIcon, PenIcon, SettingsIcon, SparkIcon } from './icons';

interface ChangelogEntry {
  tag: 'NEW' | 'FIX';
  text: string;
}

interface ChangelogRelease {
  date: string;
  items: ChangelogEntry[];
}

const RELEASES: ChangelogRelease[] = [
  {
    date: '13th July 2026',
    items: [
      {
        tag: 'NEW',
        text: 'Write journal entries straight in the app — no scan required. Jump into an editable entry pre-filled with today’s date.',
      },
    ],
  },
  {
    date: '1st June 2026',
    items: [
      {
        tag: 'NEW',
        text: 'Settings rebuilt around a provider registry — switch between Gemini, OpenAI, Claude, OpenRouter, or a local Ollama model, each with its own key and model.',
      },
    ],
  },
  {
    date: '27th April 2026',
    items: [
      {
        tag: 'FIX',
        text: 'Deep links to the Library and Settings pages now survive a page refresh on GitHub Pages.',
      },
    ],
  },
  {
    date: '24th April 2026',
    items: [
      {
        tag: 'NEW',
        text: 'First release: snap or upload a handwritten journal page and get clean, structured text back via Gemini Vision OCR.',
      },
      {
        tag: 'NEW',
        text: 'Library to search, tag, edit, and export every saved page.',
      },
    ],
  },
];

export function ChangelogPage() {
  const navigate = useNavigate();

  return (
    <div className="dashboard library-page">
      <header className="dashboard-header">
        <button className="brand-button" onClick={() => navigate(ROUTE_HOME)}>
          <span className="brand-mark" aria-hidden="true">
            <PenIcon />
          </span>
          <span className="brand-wordmark">Interlude</span>
        </button>
        <div className="header-actions">
          <button className="icon-button" onClick={() => navigate(ROUTE_LIBRARY)} title="Library" aria-label="Open library">
            <BookIcon />
          </button>
          <button className="icon-button" onClick={() => navigate(ROUTE_SETTINGS)} title="Settings" aria-label="Open OCR settings">
            <SettingsIcon />
          </button>
          <button className="icon-button active" title="Changelog" aria-label="Changelog" aria-current="page">
            <SparkIcon />
          </button>
        </div>
      </header>

      <main className="dashboard-main library-main">
        <div className="library-banner">
          <div className="library-banner-copy">
            <span className="eyebrow">Product notebook</span>
            <h1 className="library-banner-title">Changelog</h1>
          </div>
        </div>

        <section className="library-section changelog-section" aria-labelledby="changelog-title">
          <h2 id="changelog-title" className="sr-only">Release notes</h2>
          {RELEASES.map(release => (
            <div className="changelog-release" key={release.date}>
              <h3 className="changelog-date">{release.date}</h3>
              <div className="changelog-entries">
                {release.items.map((item, i) => (
                  <div className="journal-entry" key={i}>
                    <div className="entry-timestamp">{item.tag}</div>
                    <div className="entry-divider" />
                    <div className="entry-text">{item.text}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-brand">
            <div className="footer-logo" aria-hidden="true">
              <PenIcon />
            </div>
            <p className="footer-wordmark">Interlude</p>
            <p className="footer-tagline">Handwriting, finally searchable.</p>
          </div>
          <div className="footer-pills">
            <span className="footer-pill">Gemini OCR</span>
            <span className="footer-pill">Private &amp; local</span>
            <span className="footer-pill">JPG · PNG · PDF</span>
          </div>
          <p className="footer-copy">© 2026 Interlude — made with ink &amp; intention.</p>
        </div>
      </footer>
    </div>
  );
}
