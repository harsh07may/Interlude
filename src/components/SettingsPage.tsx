import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Brain,
  ArrowLeftRight,
  MessageSquare,
  Server,
  Sparkles,
} from 'lucide-react';
import type { OCRConfig } from '../types';
import type { ProviderID, ProviderConfigMap } from '../lib/ocr/types';
import { PROVIDER_LIST, PROVIDERS } from '../lib/ocr/registry';
import { ROUTE_HOME, ROUTE_LIBRARY, ROUTE_CHANGELOG, COPY_FEEDBACK_MS } from '../constants';
import { PenIcon, BookIcon, SettingsIcon, SparkIcon } from './icons';

const PROVIDER_ICONS: Record<ProviderID, React.ReactNode> = {
  gemini:     <Sparkles size={18} strokeWidth={1.75} />,
  openai:     <Brain size={18} strokeWidth={1.75} />,
  claude:     <MessageSquare size={18} strokeWidth={1.75} />,
  openrouter: <ArrowLeftRight size={18} strokeWidth={1.75} />,
  ollama:     <Server size={18} strokeWidth={1.75} />,
};

const PROVIDER_KEY_LINKS: Partial<Record<ProviderID, { label: string; href: string }>> = {
  gemini:     { label: 'Get a key ↗', href: 'https://aistudio.google.com/app/apikey' },
  openai:     { label: 'Get a key ↗', href: 'https://platform.openai.com/api-keys' },
  claude:     { label: 'Get a key ↗', href: 'https://console.anthropic.com/settings/keys' },
  openrouter: { label: 'Get a key ↗', href: 'https://openrouter.ai/keys' },
};

const PROVIDER_MODEL_LINKS: Partial<Record<ProviderID, { label: string; href: string }>> = {
  gemini:     { label: 'Model list ↗', href: 'https://ai.google.dev/gemini-api/docs/models' },
  openai:     { label: 'Model list ↗', href: 'https://platform.openai.com/docs/models' },
  claude:     { label: 'Model list ↗', href: 'https://docs.anthropic.com/en/docs/about-claude/models' },
  openrouter: { label: 'Model list ↗', href: 'https://openrouter.ai/models' },
};

interface SettingsPageProps {
  config: OCRConfig;
  onSave: (config: OCRConfig) => void;
}

export function SettingsPage({ config, onSave }: SettingsPageProps) {
  const navigate = useNavigate();
  const [localConfig, setLocalConfig] = useState<OCRConfig>(config);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<'idle' | 'ok' | 'fail'>('idle');
  const [saved, setSaved] = useState(false);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const activeId = localConfig.activeProvider;
  const activeProvider = PROVIDERS[activeId];
  const activeCfg = localConfig.providers[activeId] ?? activeProvider.defaultConfig;

  const selectProvider = (id: ProviderID) => {
    setLocalConfig(prev => ({ ...prev, activeProvider: id }));
    setTestResult('idle');
    setSaved(false);
  };

  const updateField = (field: string, value: string) => {
    setLocalConfig(prev => ({
      ...prev,
      providers: {
        ...prev.providers,
        [prev.activeProvider]: {
          ...(prev.providers[prev.activeProvider] ?? PROVIDERS[prev.activeProvider].defaultConfig),
          [field]: value,
        },
      },
    }));
    setSaved(false);
  };

  const handleTestConnection = async () => {
    if (!activeProvider.testConnection) return;
    const cfg = localConfig.providers[activeId] ?? activeProvider.defaultConfig;
    setTesting(true);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ok = await activeProvider.testConnection(cfg as any);
    setTestResult(ok ? 'ok' : 'fail');
    setTesting(false);
  };

  const handleSave = () => {
    onSave(localConfig);
    setSaved(true);
    clearTimeout(savedTimerRef.current);
    savedTimerRef.current = setTimeout(() => setSaved(false), COPY_FEEDBACK_MS);
  };

  useEffect(() => () => clearTimeout(savedTimerRef.current), []);

  const isOllama = activeId === 'ollama';
  const ollamaCfg = activeCfg as ProviderConfigMap['ollama'];
  const apiKeyCfg = activeCfg as { apiKey: string; model: string };

  return (
    <div className="settings-page">
      <header className="dashboard-header">
        <button className="brand-button" onClick={() => navigate(ROUTE_HOME)}>
          <div className="brand-mark" aria-hidden="true"><PenIcon /></div>
          <h1 className="brand-wordmark">Interlude</h1>
        </button>
        <div />
        <div className="header-actions">
          <button
            className="icon-button"
            onClick={() => navigate(ROUTE_LIBRARY)}
            title="Library"
            aria-label="Open library"
          >
            <BookIcon />
          </button>
          <button
            className="icon-button active"
            title="Settings"
            aria-label="Settings"
            aria-current="page"
          >
            <SettingsIcon />
          </button>
          <button
            className="icon-button"
            onClick={() => navigate(ROUTE_CHANGELOG)}
            title="Changelog"
            aria-label="View changelog"
          >
            <SparkIcon />
          </button>
        </div>
      </header>

      <div className="settings-content">
        <div className="settings-page-title">
          <span className="eyebrow">Configuration</span>
          <h2>Settings</h2>
        </div>

        <div className="settings-tabs" role="tablist">
          <button
            className="settings-tab active"
            role="tab"
            aria-selected="true"
          >
            AI Provider
          </button>
        </div>

        <p className="provider-section-label">Select provider</p>

        <div className="provider-grid" role="radiogroup" aria-label="AI provider">
          {PROVIDER_LIST.map(p => (
            <button
              key={p.id}
              className={`provider-card${activeId === p.id ? ' selected' : ''}`}
              onClick={() => selectProvider(p.id)}
              role="radio"
              aria-checked={activeId === p.id}
              aria-label={p.label}
            >
              <div className="provider-card__icon">{PROVIDER_ICONS[p.id]}</div>
              <span className="provider-card__label">{p.label}</span>
            </button>
          ))}
        </div>

        <div className="provider-info-card">
          <div className="provider-info-card__icon">{PROVIDER_ICONS[activeId]}</div>
          <div>
            <div className="provider-info-card__name">{activeProvider.label}</div>
            <div className="provider-info-card__tagline">{activeProvider.tagline}</div>
          </div>
        </div>

        {activeProvider.corsNote && (
          <div className="cors-warning" role="alert">
            <div>
              <div className="cors-warning__title">Browser limitation</div>
              <p className="cors-warning__body">{activeProvider.corsNote}</p>
            </div>
          </div>
        )}

        <div className="provider-form">
          {isOllama ? (
            <>
              <div className="form-field">
                <div className="form-field-header">
                  <label className="form-field-label" htmlFor="ollama-url">Base URL</label>
                </div>
                <input
                  id="ollama-url"
                  type="url"
                  className="input-field"
                  value={ollamaCfg.baseUrl}
                  onChange={e => { updateField('baseUrl', e.target.value); setTestResult('idle'); }}
                  placeholder="http://localhost:11434"
                />
                <p className="form-help">Start Ollama with <code>OLLAMA_ORIGINS=*</code> to allow browser access.</p>
              </div>
              <div className="form-field">
                <label className="form-field-label" htmlFor="ollama-model">Model</label>
                <input
                  id="ollama-model"
                  type="text"
                  className="input-field"
                  value={ollamaCfg.model}
                  onChange={e => updateField('model', e.target.value)}
                  placeholder="llava"
                />
                <p className="form-help">Must support vision. Try <code>llava</code> or <code>llava-llama3</code>.</p>
              </div>
              <div className="settings-connection-row">
                <button
                  className="btn btn-secondary"
                  onClick={handleTestConnection}
                  disabled={testing}
                >
                  {testing ? 'Testing…' : 'Test connection'}
                </button>
                {testResult === 'ok' && <span className="settings-connection-ok">Connected</span>}
                {testResult === 'fail' && <span className="settings-connection-fail">Cannot connect</span>}
              </div>
            </>
          ) : (
            <>
              <div className="form-field">
                <div className="form-field-header">
                  <label className="form-field-label" htmlFor="provider-api-key">API Key</label>
                  {PROVIDER_KEY_LINKS[activeId] && (
                    <a
                      className="field-link"
                      href={PROVIDER_KEY_LINKS[activeId]!.href}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {PROVIDER_KEY_LINKS[activeId]!.label}
                    </a>
                  )}
                </div>
                <input
                  id="provider-api-key"
                  type="password"
                  className="input-field"
                  value={apiKeyCfg.apiKey}
                  onChange={e => updateField('apiKey', e.target.value)}
                  placeholder="Paste your API key…"
                  autoComplete="off"
                />
                <p className="form-help">Stored in this browser session only — cleared when you close this tab.</p>
              </div>
              <div className="form-field">
                <div className="form-field-header">
                  <label className="form-field-label" htmlFor="provider-model">Model</label>
                  {PROVIDER_MODEL_LINKS[activeId] && (
                    <a
                      className="field-link"
                      href={PROVIDER_MODEL_LINKS[activeId]!.href}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {PROVIDER_MODEL_LINKS[activeId]!.label}
                    </a>
                  )}
                </div>
                <input
                  id="provider-model"
                  type="text"
                  className="input-field"
                  value={apiKeyCfg.model}
                  onChange={e => updateField('model', e.target.value)}
                />
              </div>
            </>
          )}

          <div className="provider-form-actions">
            {saved && <span className="settings-saved">Saved!</span>}
            <button className="btn btn-primary" onClick={handleSave}>
              Save Settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
