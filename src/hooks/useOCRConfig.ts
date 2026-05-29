import { useState } from 'react';
import type { OCRConfig, ProviderID } from '../lib/ocr/types';
import { STORAGE_KEY_OCR_CONFIG } from '../constants';

const SESSION_KEYS: Record<Exclude<ProviderID, 'ollama'>, string> = {
  gemini:     'session:ocr:gemini',
  openai:     'session:ocr:openai',
  claude:     'session:ocr:claude',
  openrouter: 'session:ocr:openrouter',
};

const DEFAULT_CONFIG: OCRConfig = {
  activeProvider: 'gemini',
  providers: {
    gemini:     { apiKey: '', model: 'gemini-2.5-flash' },
    openai:     { apiKey: '', model: 'gpt-4o-mini' },
    claude:     { apiKey: '', model: 'claude-3-5-haiku-20241022' },
    openrouter: { apiKey: '', model: 'google/gemini-flash-1.5' },
    ollama:     { baseUrl: 'http://localhost:11434', model: 'llava' },
  },
};

function isValidConfig(value: unknown): value is OCRConfig {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  const VALID: ProviderID[] = ['gemini', 'openai', 'claude', 'openrouter', 'ollama'];
  return VALID.includes(v.activeProvider as ProviderID) && typeof v.providers === 'object';
}

function mergeSessionKeys(config: OCRConfig): OCRConfig {
  const providers = { ...config.providers };
  for (const [id, sessionKey] of Object.entries(SESSION_KEYS)) {
    const provId = id as Exclude<ProviderID, 'ollama'>;
    const key = sessionStorage.getItem(sessionKey);
    if (key) {
      providers[provId] = { ...(providers[provId] ?? DEFAULT_CONFIG.providers[provId]!), apiKey: key };
    }
  }
  return { ...config, providers };
}

function loadStoredConfig(): OCRConfig {
  try {
    const stored = localStorage.getItem(STORAGE_KEY_OCR_CONFIG);
    if (stored) {
      const parsed: unknown = JSON.parse(stored);
      if (isValidConfig(parsed)) return mergeSessionKeys(parsed);
    }
  } catch {
    // corrupted — fall back
  }
  return mergeSessionKeys(DEFAULT_CONFIG);
}

export function useOCRConfig() {
  const [config, setConfigState] = useState<OCRConfig>(loadStoredConfig);

  const setConfig = (newConfig: OCRConfig) => {
    setConfigState(newConfig);

    // API keys go to sessionStorage only
    for (const [id, sessionKey] of Object.entries(SESSION_KEYS)) {
      const provId = id as Exclude<ProviderID, 'ollama'>;
      const apiKey = (newConfig.providers[provId] as { apiKey?: string } | undefined)?.apiKey;
      if (apiKey) {
        sessionStorage.setItem(sessionKey, apiKey);
      } else {
        sessionStorage.removeItem(sessionKey);
      }
    }

    // Strip API keys before writing to localStorage
    const stripped: OCRConfig = {
      activeProvider: newConfig.activeProvider,
      providers: Object.fromEntries(
        Object.entries(newConfig.providers).map(([id, cfg]) => {
          if (id in SESSION_KEYS) {
            return [id, { ...(cfg as Record<string, string>), apiKey: '' }];
          }
          return [id, cfg];
        })
      ) as OCRConfig['providers'],
    };

    try {
      localStorage.setItem(STORAGE_KEY_OCR_CONFIG, JSON.stringify(stripped));
    } catch {
      console.error('Failed to save OCR config');
    }
  };

  return { config, setConfig };
}
