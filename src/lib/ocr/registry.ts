import type { Provider, ProviderID } from './types';
import { geminiProvider } from './providers/gemini';
import { openaiProvider } from './providers/openai';
import { claudeProvider } from './providers/claude';
import { openrouterProvider } from './providers/openrouter';
import { ollamaProvider } from './providers/ollama';

export const PROVIDERS: { [K in ProviderID]: Provider<K> } = {
  gemini: geminiProvider,
  openai: openaiProvider,
  claude: claudeProvider,
  openrouter: openrouterProvider,
  ollama: ollamaProvider,
};

export const PROVIDER_LIST: Provider[] = Object.values(PROVIDERS);
