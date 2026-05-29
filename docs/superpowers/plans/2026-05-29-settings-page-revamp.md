# Settings Page Revamp — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the SettingsModal with a full `/settings` page and introduce a provider registry supporting Gemini, OpenAI, Claude, OpenRouter, and Ollama.

**Architecture:** Five provider modules each implement a shared `Provider<ID>` interface and self-register via a central `PROVIDERS` map. `runOCR(image, config)` dispatches to the active provider in one call. `SettingsPage` renders itself from `PROVIDER_LIST` with no hardcoded provider names. `useOCRConfig` stores per-provider configs in localStorage (no API keys) and API keys in sessionStorage per provider.

**Tech Stack:** React 19, TypeScript, Vite, react-router-dom (HashRouter), Vitest + @testing-library/react, framer-motion, lucide-react

---

## File Map

### New files
| Path | Responsibility |
|------|----------------|
| `src/lib/ocr/types.ts` | `ProviderID`, `ProviderConfigMap`, `OCRConfig`, `Provider<ID>` interface |
| `src/lib/ocr/utils.ts` | Shared `OCR_PROMPT` constant + `fileToBase64` helper |
| `src/lib/ocr/providers/gemini.ts` | Gemini provider (migrated from `geminiOcr.ts`) |
| `src/lib/ocr/providers/openai.ts` | OpenAI provider |
| `src/lib/ocr/providers/claude.ts` | Claude provider |
| `src/lib/ocr/providers/openrouter.ts` | OpenRouter provider |
| `src/lib/ocr/providers/ollama.ts` | Ollama provider |
| `src/lib/ocr/registry.ts` | `PROVIDERS` map + `PROVIDER_LIST` |
| `src/lib/ocr/runOCR.ts` | Single dispatch function |
| `src/components/SettingsPage.tsx` | Full-page settings component |
| `src/test/ocrProviders.test.ts` | `validateConfig` tests for all five providers |
| `src/test/runOCR.test.ts` | Dispatch tests |
| `src/test/useOCRConfig.test.ts` | Config hook tests |

### Modified files
| Path | Change |
|------|--------|
| `src/types/index.ts` | Remove `BackendOCRResponse`; re-export `OCRConfig` from `src/lib/ocr/types.ts` |
| `src/constants/index.ts` | Add `ROUTE_SETTINGS`; remove Gemini-specific constants (moved into provider) |
| `src/hooks/useOCRConfig.ts` | Full rewrite — new shape, per-key sessionStorage |
| `src/App.tsx` | Remove modal state + `<SettingsModal>`; add `/settings` route |
| `src/components/DigitizeModal.tsx` | Replace if-else dispatch with `runOCR` |
| `src/components/Dashboard.tsx` | Settings button navigates to `/settings` |
| `src/components/LibraryPage.tsx` | Settings button navigates to `/settings` |
| `src/App.css` | Add settings page styles |

### Deleted files
- `src/lib/geminiOcr.ts`
- `src/lib/backendOcr.ts`
- `src/components/SettingsModal.tsx`

---

## Task 1: OCR types foundation

**Files:**
- Create: `src/lib/ocr/types.ts`
- Create: `src/lib/ocr/utils.ts`

- [ ] **Step 1: Create `src/lib/ocr/types.ts`**

`ProviderID`, `ProviderConfigMap`, and `OCRConfig` live in `src/types/index.ts` (added in Task 8). This file only defines the `Provider<ID>` interface and re-exports the OCR types for layer-local convenience — avoiding a circular dependency.

```typescript
import type { OCRExtraction, OCRError, ProviderID, ProviderConfigMap } from '../../types';

export interface Provider<ID extends ProviderID = ProviderID> {
  id: ID;
  label: string;
  tagline: string;
  /** Shown as warning banner in SettingsPage when this provider is selected. */
  corsNote?: string;
  defaultConfig: ProviderConfigMap[ID];
  run(image: File, config: ProviderConfigMap[ID]): Promise<OCRExtraction>;
  validateConfig(config: Partial<ProviderConfigMap[ID]>): OCRError | null;
  testConnection?(config: ProviderConfigMap[ID]): Promise<boolean>;
}

// Re-export for OCR-layer consumers so they can import from one place.
export type { OCRConfig, ProviderID, ProviderConfigMap } from '../../types';
```

- [ ] **Step 2: Create `src/lib/ocr/utils.ts`**

```typescript
export const OCR_PROMPT = `Transcribe all text from this handwritten journal page.
Output format — one entry per line:
  HH:MM - text content
If there is a date header at the top, put it on the first line before the entries.
Output only the transcribed text. No commentary, no markdown, no extra formatting.`;

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
```

- [ ] **Step 3: Run TypeScript check**

```bash
pnpm run build 2>&1 | head -30
```

Expected: No errors in the new files. (Other files still import from old locations — that's fine for now.)

- [ ] **Step 4: Commit**

```bash
git add src/lib/ocr/types.ts src/lib/ocr/utils.ts
git commit -m "feat: add OCR provider types and shared utils"
```

---

## Task 2: Gemini provider

**Files:**
- Create: `src/lib/ocr/providers/gemini.ts`
- Create: `src/test/ocrProviders.test.ts` (start file, add more providers in later tasks)

- [ ] **Step 1: Write failing tests for geminiProvider.validateConfig**

Create `src/test/ocrProviders.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { geminiProvider } from '../lib/ocr/providers/gemini';

describe('geminiProvider.validateConfig', () => {
  it('returns an error when apiKey is empty', () => {
    expect(geminiProvider.validateConfig({ apiKey: '', model: 'gemini-2.5-flash' }))
      .toMatchObject({ code: 'ocr-failed' });
  });

  it('returns an error when apiKey is whitespace', () => {
    expect(geminiProvider.validateConfig({ apiKey: '   ', model: 'gemini-2.5-flash' }))
      .toMatchObject({ code: 'ocr-failed' });
  });

  it('returns an error when model is empty', () => {
    expect(geminiProvider.validateConfig({ apiKey: 'AIzaKey', model: '' }))
      .toMatchObject({ code: 'ocr-failed' });
  });

  it('returns null for valid config', () => {
    expect(geminiProvider.validateConfig({ apiKey: 'AIzaKey', model: 'gemini-2.5-flash' }))
      .toBeNull();
  });
});
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
pnpm run test -- src/test/ocrProviders.test.ts
```

Expected: FAIL — `geminiProvider` not found.

- [ ] **Step 3: Create `src/lib/ocr/providers/gemini.ts`**

```typescript
import { parseOCROutput } from '../../ocrParser';
import type { OCRError } from '../../../types';
import type { Provider } from '../types';
import { OCR_PROMPT, fileToBase64 } from '../utils';

const GEMINI_API_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const GEMINI_DEFAULT_MODEL = 'gemini-2.5-flash';
const QUOTA_BLOCKED_MODELS = new Set(['gemini-3.1-pro', 'gemini-3.1-pro-preview']);

export const geminiProvider: Provider<'gemini'> = {
  id: 'gemini',
  label: 'Gemini',
  tagline: 'Google · Best free tier · Multimodal',
  defaultConfig: { apiKey: '', model: GEMINI_DEFAULT_MODEL },

  validateConfig(config) {
    if (!config.apiKey?.trim()) {
      return { code: 'ocr-failed', message: 'Gemini API key not set. Add it in Settings.' };
    }
    const model = config.model?.trim();
    if (!model) {
      return { code: 'ocr-failed', message: 'Gemini model not set. Check Settings.' };
    }
    if (QUOTA_BLOCKED_MODELS.has(model)) {
      return { code: 'ocr-failed', message: `Model ${model} is quota-blocked. Try gemini-2.5-flash.` };
    }
    return null;
  },

  async run(image, config) {
    const apiKey = config.apiKey.trim();
    const model = config.model.trim();
    const base64 = await fileToBase64(image);
    const url = `${GEMINI_API_BASE_URL}/${encodeURIComponent(model)}:generateContent`;

    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: OCR_PROMPT }, { inline_data: { mime_type: image.type || 'image/jpeg', data: base64 } }] }],
          generationConfig: { temperature: 0.1 },
        }),
      });
    } catch {
      throw { code: 'backend-unreachable', message: 'Could not reach Gemini API. Check your connection.' } satisfies OCRError;
    }

    if (!response.ok) {
      const msg = await readError(response);
      if (response.status === 401 || response.status === 403) {
        throw { code: 'ocr-failed', message: 'Invalid Gemini API key. Check Settings.' } satisfies OCRError;
      }
      if (response.status === 400 || response.status === 404) {
        throw { code: 'ocr-failed', message: msg ? `Gemini rejected the request: ${msg}` : 'Gemini rejected the request. Check the model name in Settings.' } satisfies OCRError;
      }
      if (response.status === 429) {
        const delay = retryDelay(response, msg);
        throw { code: 'ocr-failed', message: `Gemini quota hit for ${model}.${delay ? ` Retry in about ${delay}.` : ' Try a Flash/Flash-Lite model.'}` } satisfies OCRError;
      }
      throw { code: 'ocr-failed', message: `Gemini error ${response.status}${msg ? ': ' + msg : ''}` } satisfies OCRError;
    }

    const data = await response.json();
    const text = extractGeminiText(data);
    if (!text?.trim()) {
      throw { code: 'ocr-failed', message: 'Gemini returned no text. Try a clearer image.' } satisfies OCRError;
    }
    return parseOCROutput(text);
  },
};

async function readError(res: Response): Promise<string> {
  const body = await res.json().catch(() => null);
  return body?.error?.message ?? '';
}

function retryDelay(res: Response, fallback: string): string {
  const after = res.headers.get('retry-after');
  if (after) return `${after}s`;
  const match = fallback.match(/retry in ([\d.]+)s/i);
  if (!match) return '';
  const s = Math.ceil(Number(match[1]));
  return Number.isFinite(s) ? `${s}s` : '';
}

function extractGeminiText(data: unknown): string {
  if (!isGeminiResponse(data)) return '';
  return data.candidates
    .flatMap(c => c.content?.parts ?? [])
    .map(p => p.text ?? '')
    .join('\n')
    .trim();
}

function isGeminiResponse(data: unknown): data is {
  candidates: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
} {
  return typeof data === 'object' && data !== null && Array.isArray((data as Record<string, unknown>).candidates);
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
pnpm run test -- src/test/ocrProviders.test.ts
```

Expected: 4 passing.

- [ ] **Step 5: Commit**

```bash
git add src/lib/ocr/providers/gemini.ts src/test/ocrProviders.test.ts
git commit -m "feat: add Gemini OCR provider"
```

---

## Task 3: OpenAI provider

**Files:**
- Create: `src/lib/ocr/providers/openai.ts`
- Modify: `src/test/ocrProviders.test.ts`

- [ ] **Step 1: Add OpenAI tests to `src/test/ocrProviders.test.ts`**

Append to the file:

```typescript
import { openaiProvider } from '../lib/ocr/providers/openai';

describe('openaiProvider.validateConfig', () => {
  it('returns an error when apiKey is empty', () => {
    expect(openaiProvider.validateConfig({ apiKey: '', model: 'gpt-4o-mini' }))
      .toMatchObject({ code: 'ocr-failed' });
  });

  it('returns an error when model is empty', () => {
    expect(openaiProvider.validateConfig({ apiKey: 'sk-key', model: '' }))
      .toMatchObject({ code: 'ocr-failed' });
  });

  it('returns null for valid config', () => {
    expect(openaiProvider.validateConfig({ apiKey: 'sk-key', model: 'gpt-4o-mini' }))
      .toBeNull();
  });
});
```

- [ ] **Step 2: Run to confirm the new tests fail**

```bash
pnpm run test -- src/test/ocrProviders.test.ts
```

Expected: 4 passing (Gemini), 3 failing (OpenAI not found).

- [ ] **Step 3: Create `src/lib/ocr/providers/openai.ts`**

```typescript
import { parseOCROutput } from '../../ocrParser';
import type { OCRError } from '../../../types';
import type { Provider } from '../types';
import { OCR_PROMPT, fileToBase64 } from '../utils';

export const openaiProvider: Provider<'openai'> = {
  id: 'openai',
  label: 'OpenAI',
  tagline: 'OpenAI · GPT-4o vision',
  defaultConfig: { apiKey: '', model: 'gpt-4o-mini' },

  validateConfig(config) {
    if (!config.apiKey?.trim()) {
      return { code: 'ocr-failed', message: 'OpenAI API key not set. Add it in Settings.' };
    }
    if (!config.model?.trim()) {
      return { code: 'ocr-failed', message: 'OpenAI model not set. Check Settings.' };
    }
    return null;
  },

  async run(image, config) {
    const base64 = await fileToBase64(image);
    const mimeType = image.type || 'image/jpeg';

    let response: Response;
    try {
      response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.apiKey.trim()}`,
        },
        body: JSON.stringify({
          model: config.model.trim(),
          messages: [{
            role: 'user',
            content: [
              { type: 'text', text: OCR_PROMPT },
              { type: 'image_url', image_url: { url: `data:${mimeType};base64,${base64}` } },
            ],
          }],
          max_tokens: 2048,
        }),
      });
    } catch {
      throw { code: 'backend-unreachable', message: 'Could not reach OpenAI API. Check your connection.' } satisfies OCRError;
    }

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      const msg: string = body?.error?.message ?? '';
      if (response.status === 401) {
        throw { code: 'ocr-failed', message: 'Invalid OpenAI API key. Check Settings.' } satisfies OCRError;
      }
      if (response.status === 429) {
        throw { code: 'ocr-failed', message: 'OpenAI rate limit reached. Wait a moment and try again.' } satisfies OCRError;
      }
      throw { code: 'ocr-failed', message: `OpenAI error ${response.status}${msg ? ': ' + msg : ''}` } satisfies OCRError;
    }

    const data = await response.json();
    const text: string = data?.choices?.[0]?.message?.content ?? '';
    if (!text.trim()) {
      throw { code: 'ocr-failed', message: 'OpenAI returned no text. Try a clearer image.' } satisfies OCRError;
    }
    return parseOCROutput(text);
  },
};
```

- [ ] **Step 4: Run tests**

```bash
pnpm run test -- src/test/ocrProviders.test.ts
```

Expected: 7 passing.

- [ ] **Step 5: Commit**

```bash
git add src/lib/ocr/providers/openai.ts src/test/ocrProviders.test.ts
git commit -m "feat: add OpenAI OCR provider"
```

---

## Task 4: Claude provider

**Files:**
- Create: `src/lib/ocr/providers/claude.ts`
- Modify: `src/test/ocrProviders.test.ts`

- [ ] **Step 1: Add Claude tests**

Append to `src/test/ocrProviders.test.ts`:

```typescript
import { claudeProvider } from '../lib/ocr/providers/claude';

describe('claudeProvider.validateConfig', () => {
  it('returns an error when apiKey is empty', () => {
    expect(claudeProvider.validateConfig({ apiKey: '', model: 'claude-3-5-haiku-20241022' }))
      .toMatchObject({ code: 'ocr-failed' });
  });

  it('returns an error when model is empty', () => {
    expect(claudeProvider.validateConfig({ apiKey: 'sk-ant-key', model: '' }))
      .toMatchObject({ code: 'ocr-failed' });
  });

  it('returns null for valid config', () => {
    expect(claudeProvider.validateConfig({ apiKey: 'sk-ant-key', model: 'claude-3-5-haiku-20241022' }))
      .toBeNull();
  });

  it('exposes a corsNote', () => {
    expect(claudeProvider.corsNote).toBeTruthy();
  });
});
```

- [ ] **Step 2: Run to confirm they fail**

```bash
pnpm run test -- src/test/ocrProviders.test.ts
```

Expected: 7 passing, 4 failing.

- [ ] **Step 3: Create `src/lib/ocr/providers/claude.ts`**

```typescript
import { parseOCROutput } from '../../ocrParser';
import type { OCRError } from '../../../types';
import type { Provider } from '../types';
import { OCR_PROMPT, fileToBase64 } from '../utils';

export const claudeProvider: Provider<'claude'> = {
  id: 'claude',
  label: 'Claude',
  tagline: 'Anthropic · claude-3-5 series',
  corsNote: "Anthropic's API doesn't support direct browser requests. This requires a CORS proxy or browser extension. Alternatively, use OpenRouter — it carries Claude models and works from browsers.",
  defaultConfig: { apiKey: '', model: 'claude-3-5-haiku-20241022' },

  validateConfig(config) {
    if (!config.apiKey?.trim()) {
      return { code: 'ocr-failed', message: 'Claude API key not set. Add it in Settings.' };
    }
    if (!config.model?.trim()) {
      return { code: 'ocr-failed', message: 'Claude model not set. Check Settings.' };
    }
    return null;
  },

  async run(image, config) {
    const base64 = await fileToBase64(image);
    const mimeType = image.type || 'image/jpeg';

    let response: Response;
    try {
      response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': config.apiKey.trim(),
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: config.model.trim(),
          max_tokens: 2048,
          messages: [{
            role: 'user',
            content: [
              { type: 'image', source: { type: 'base64', media_type: mimeType, data: base64 } },
              { type: 'text', text: OCR_PROMPT },
            ],
          }],
        }),
      });
    } catch {
      throw { code: 'backend-unreachable', message: 'Could not reach Claude API. This may be a CORS issue — see the warning in Settings.' } satisfies OCRError;
    }

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      const msg: string = body?.error?.message ?? '';
      if (response.status === 401) {
        throw { code: 'ocr-failed', message: 'Invalid Claude API key. Check Settings.' } satisfies OCRError;
      }
      if (response.status === 529 || response.status === 429) {
        throw { code: 'ocr-failed', message: 'Claude is overloaded. Wait a moment and try again.' } satisfies OCRError;
      }
      throw { code: 'ocr-failed', message: `Claude error ${response.status}${msg ? ': ' + msg : ''}` } satisfies OCRError;
    }

    const data = await response.json();
    const text: string = data?.content?.[0]?.text ?? '';
    if (!text.trim()) {
      throw { code: 'ocr-failed', message: 'Claude returned no text. Try a clearer image.' } satisfies OCRError;
    }
    return parseOCROutput(text);
  },
};
```

- [ ] **Step 4: Run tests**

```bash
pnpm run test -- src/test/ocrProviders.test.ts
```

Expected: 11 passing.

- [ ] **Step 5: Commit**

```bash
git add src/lib/ocr/providers/claude.ts src/test/ocrProviders.test.ts
git commit -m "feat: add Claude OCR provider"
```

---

## Task 5: OpenRouter provider

**Files:**
- Create: `src/lib/ocr/providers/openrouter.ts`
- Modify: `src/test/ocrProviders.test.ts`

- [ ] **Step 1: Add OpenRouter tests**

Append to `src/test/ocrProviders.test.ts`:

```typescript
import { openrouterProvider } from '../lib/ocr/providers/openrouter';

describe('openrouterProvider.validateConfig', () => {
  it('returns an error when apiKey is empty', () => {
    expect(openrouterProvider.validateConfig({ apiKey: '', model: 'google/gemini-flash-1.5' }))
      .toMatchObject({ code: 'ocr-failed' });
  });

  it('returns an error when model is empty', () => {
    expect(openrouterProvider.validateConfig({ apiKey: 'sk-or-key', model: '' }))
      .toMatchObject({ code: 'ocr-failed' });
  });

  it('returns null for valid config', () => {
    expect(openrouterProvider.validateConfig({ apiKey: 'sk-or-key', model: 'google/gemini-flash-1.5' }))
      .toBeNull();
  });
});
```

- [ ] **Step 2: Run to confirm they fail**

```bash
pnpm run test -- src/test/ocrProviders.test.ts
```

Expected: 11 passing, 3 failing.

- [ ] **Step 3: Create `src/lib/ocr/providers/openrouter.ts`**

```typescript
import { parseOCROutput } from '../../ocrParser';
import type { OCRError } from '../../../types';
import type { Provider } from '../types';
import { OCR_PROMPT, fileToBase64 } from '../utils';

export const openrouterProvider: Provider<'openrouter'> = {
  id: 'openrouter',
  label: 'OpenRouter',
  tagline: 'Any model · Browser-friendly',
  defaultConfig: { apiKey: '', model: 'google/gemini-flash-1.5' },

  validateConfig(config) {
    if (!config.apiKey?.trim()) {
      return { code: 'ocr-failed', message: 'OpenRouter API key not set. Add it in Settings.' };
    }
    if (!config.model?.trim()) {
      return { code: 'ocr-failed', message: 'OpenRouter model not set. Check Settings.' };
    }
    return null;
  },

  async run(image, config) {
    const base64 = await fileToBase64(image);
    const mimeType = image.type || 'image/jpeg';

    let response: Response;
    try {
      response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.apiKey.trim()}`,
          'HTTP-Referer': 'https://harsh07may.github.io/Interlude/',
          'X-Title': 'Interlude',
        },
        body: JSON.stringify({
          model: config.model.trim(),
          messages: [{
            role: 'user',
            content: [
              { type: 'text', text: OCR_PROMPT },
              { type: 'image_url', image_url: { url: `data:${mimeType};base64,${base64}` } },
            ],
          }],
        }),
      });
    } catch {
      throw { code: 'backend-unreachable', message: 'Could not reach OpenRouter. Check your connection.' } satisfies OCRError;
    }

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      const msg: string = body?.error?.message ?? '';
      if (response.status === 401) {
        throw { code: 'ocr-failed', message: 'Invalid OpenRouter API key. Check Settings.' } satisfies OCRError;
      }
      if (response.status === 429) {
        throw { code: 'ocr-failed', message: 'OpenRouter rate limit reached. Wait a moment and try again.' } satisfies OCRError;
      }
      throw { code: 'ocr-failed', message: `OpenRouter error ${response.status}${msg ? ': ' + msg : ''}` } satisfies OCRError;
    }

    const data = await response.json();
    const text: string = data?.choices?.[0]?.message?.content ?? '';
    if (!text.trim()) {
      throw { code: 'ocr-failed', message: 'OpenRouter returned no text. Try a different model or clearer image.' } satisfies OCRError;
    }
    return parseOCROutput(text);
  },
};
```

- [ ] **Step 4: Run tests**

```bash
pnpm run test -- src/test/ocrProviders.test.ts
```

Expected: 14 passing.

- [ ] **Step 5: Commit**

```bash
git add src/lib/ocr/providers/openrouter.ts src/test/ocrProviders.test.ts
git commit -m "feat: add OpenRouter OCR provider"
```

---

## Task 6: Ollama provider

**Files:**
- Create: `src/lib/ocr/providers/ollama.ts`
- Modify: `src/test/ocrProviders.test.ts`

- [ ] **Step 1: Add Ollama tests**

Append to `src/test/ocrProviders.test.ts`:

```typescript
import { ollamaProvider } from '../lib/ocr/providers/ollama';

describe('ollamaProvider.validateConfig', () => {
  it('returns an error when baseUrl is empty', () => {
    expect(ollamaProvider.validateConfig({ baseUrl: '', model: 'llava' }))
      .toMatchObject({ code: 'ocr-failed' });
  });

  it('returns an error when baseUrl is not a valid URL', () => {
    expect(ollamaProvider.validateConfig({ baseUrl: 'not-a-url', model: 'llava' }))
      .toMatchObject({ code: 'ocr-failed' });
  });

  it('returns an error when model is empty', () => {
    expect(ollamaProvider.validateConfig({ baseUrl: 'http://localhost:11434', model: '' }))
      .toMatchObject({ code: 'ocr-failed' });
  });

  it('returns null for valid config', () => {
    expect(ollamaProvider.validateConfig({ baseUrl: 'http://localhost:11434', model: 'llava' }))
      .toBeNull();
  });
});
```

- [ ] **Step 2: Run to confirm they fail**

```bash
pnpm run test -- src/test/ocrProviders.test.ts
```

Expected: 14 passing, 4 failing.

- [ ] **Step 3: Create `src/lib/ocr/providers/ollama.ts`**

```typescript
import { parseOCROutput } from '../../ocrParser';
import type { OCRError } from '../../../types';
import { isValidBackendUrl } from '../../utils';
import type { Provider } from '../types';
import { OCR_PROMPT, fileToBase64 } from '../utils';

export const ollamaProvider: Provider<'ollama'> = {
  id: 'ollama',
  label: 'Ollama',
  tagline: 'Local · No API key needed',
  defaultConfig: { baseUrl: 'http://localhost:11434', model: 'llava' },

  validateConfig(config) {
    if (!isValidBackendUrl(config.baseUrl ?? '')) {
      return { code: 'ocr-failed', message: config.baseUrl?.trim() ? 'Invalid Ollama URL. Must start with http:// or https://' : 'Ollama base URL not set. Check Settings.' };
    }
    if (!config.model?.trim()) {
      return { code: 'ocr-failed', message: 'Ollama model not set. Check Settings.' };
    }
    return null;
  },

  async testConnection(config) {
    try {
      const response = await fetch(`${config.baseUrl.replace(/\/$/, '')}/api/tags`);
      return response.ok;
    } catch {
      return false;
    }
  },

  async run(image, config) {
    const base64 = await fileToBase64(image);
    const url = `${config.baseUrl.replace(/\/$/, '')}/api/chat`;

    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: config.model.trim(),
          messages: [{
            role: 'user',
            content: OCR_PROMPT,
            images: [base64],
          }],
          stream: false,
        }),
      });
    } catch {
      throw { code: 'backend-unreachable', message: 'Could not reach Ollama. Is it running? Set OLLAMA_ORIGINS=* to allow browser access.' } satisfies OCRError;
    }

    if (!response.ok) {
      throw { code: 'backend-unreachable', message: `Ollama returned ${response.status}. Check the model name and that Ollama is running.` } satisfies OCRError;
    }

    const data = await response.json();
    const text: string = data?.message?.content ?? '';
    if (!text.trim()) {
      throw { code: 'ocr-failed', message: 'Ollama returned no text. Does your model support vision? Try llava.' } satisfies OCRError;
    }
    return parseOCROutput(text);
  },
};
```

- [ ] **Step 4: Run tests**

```bash
pnpm run test -- src/test/ocrProviders.test.ts
```

Expected: 18 passing.

- [ ] **Step 5: Commit**

```bash
git add src/lib/ocr/providers/ollama.ts src/test/ocrProviders.test.ts
git commit -m "feat: add Ollama OCR provider"
```

---

## Task 7: Registry and runOCR dispatch

**Files:**
- Create: `src/lib/ocr/registry.ts`
- Create: `src/lib/ocr/runOCR.ts`
- Create: `src/test/runOCR.test.ts`

- [ ] **Step 1: Write failing tests for runOCR**

Create `src/test/runOCR.test.ts`:

```typescript
import { describe, it, expect, vi, afterEach } from 'vitest';
import * as geminiModule from '../lib/ocr/providers/gemini';
import { runOCR } from '../lib/ocr/runOCR';
import type { OCRConfig } from '../lib/ocr/types';

describe('runOCR', () => {
  afterEach(() => vi.restoreAllMocks());

  it('throws a validation error when config is invalid', async () => {
    const config: OCRConfig = {
      activeProvider: 'gemini',
      providers: { gemini: { apiKey: '', model: 'gemini-2.5-flash' } },
    };
    await expect(
      runOCR(new File([], 'img.jpg', { type: 'image/jpeg' }), config)
    ).rejects.toMatchObject({ code: 'ocr-failed' });
  });

  it('delegates to the active provider when config is valid', async () => {
    const mockResult = { date: '', entries: [], rawText: '', confidence: 0.85 };
    vi.spyOn(geminiModule.geminiProvider, 'run').mockResolvedValue(mockResult);

    const config: OCRConfig = {
      activeProvider: 'gemini',
      providers: { gemini: { apiKey: 'valid-key', model: 'gemini-2.5-flash' } },
    };
    await expect(
      runOCR(new File([], 'img.jpg', { type: 'image/jpeg' }), config)
    ).resolves.toEqual(mockResult);
  });

  it('throws when the active provider has no config entry', async () => {
    const config: OCRConfig = { activeProvider: 'openai', providers: {} };
    await expect(
      runOCR(new File([], 'img.jpg', { type: 'image/jpeg' }), config)
    ).rejects.toMatchObject({ code: 'ocr-failed' });
  });
});
```

- [ ] **Step 2: Run to confirm they fail**

```bash
pnpm run test -- src/test/runOCR.test.ts
```

Expected: FAIL — `runOCR` not found.

- [ ] **Step 3: Create `src/lib/ocr/registry.ts`**

```typescript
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
```

- [ ] **Step 4: Create `src/lib/ocr/runOCR.ts`**

```typescript
import type { OCRExtraction } from '../../types';
import type { OCRConfig } from './types';
import { PROVIDERS } from './registry';

export function runOCR(image: File, config: OCRConfig): Promise<OCRExtraction> {
  const provider = PROVIDERS[config.activeProvider];
  const cfg = config.providers[config.activeProvider];
  const err = provider.validateConfig(cfg ?? {});
  if (err) return Promise.reject(err);
  return provider.run(image, cfg!);
}
```

- [ ] **Step 5: Run tests**

```bash
pnpm run test -- src/test/runOCR.test.ts
```

Expected: 3 passing.

- [ ] **Step 6: Run all tests to ensure nothing broke**

```bash
pnpm run test
```

Expected: All passing.

- [ ] **Step 7: Commit**

```bash
git add src/lib/ocr/registry.ts src/lib/ocr/runOCR.ts src/test/runOCR.test.ts
git commit -m "feat: add OCR provider registry and runOCR dispatch"
```

---

## Task 8: Constants and types cleanup

**Files:**
- Modify: `src/constants/index.ts`
- Modify: `src/types/index.ts`

- [ ] **Step 1: Update `src/constants/index.ts`**

Add `ROUTE_SETTINGS` and remove the three Gemini constants that moved into `providers/gemini.ts`. The final file:

```typescript
// ─── Storage ──────────────────────────────────────────────────────────────────

export const STORAGE_KEY_OCR_CONFIG = 'journal-digitizer-ocr-config';
export const STORAGE_KEY_PAGES = 'journal-digitizer-scanned-pages';

// ─── Routes ───────────────────────────────────────────────────────────────────

export const ROUTE_HOME = '/';
export const ROUTE_LIBRARY = '/library';
export const ROUTE_SETTINGS = '/settings';

// ─── File Upload ──────────────────────────────────────────────────────────────

export const ACCEPTED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'application/pdf',
] as const;

/** 10 MB */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

// ─── OCR ──────────────────────────────────────────────────────────────────────

/** Placeholder confidence value returned by the parser (not computed per-image). */
export const DEFAULT_OCR_CONFIDENCE = 0.85;

// ─── UI ───────────────────────────────────────────────────────────────────────

/** Duration (ms) the "Copied!" feedback badge is shown. */
export const COPY_FEEDBACK_MS = 2000;

export const DEFAULT_PAGE_TITLE = 'Untitled page';

export const ANIM_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
```

(Removed: `SESSION_KEY_GEMINI_API_KEY`, `GEMINI_API_BASE_URL`, `GEMINI_DEFAULT_MODEL`, `QUOTA_BLOCKED_MODELS`)

- [ ] **Step 2: Update `src/types/index.ts`**

Add `ProviderID`, `ProviderConfigMap`, and the new `OCRConfig` shape directly here. Remove `BackendOCRResponse`. The full file:

```typescript
// ─── Provider types ───────────────────────────────────────────────────────────

export type ProviderID = 'gemini' | 'openai' | 'claude' | 'openrouter' | 'ollama';

export type ProviderConfigMap = {
  gemini:     { apiKey: string; model: string };
  openai:     { apiKey: string; model: string };
  claude:     { apiKey: string; model: string };
  openrouter: { apiKey: string; model: string };
  ollama:     { baseUrl: string; model: string };
};

export interface OCRConfig {
  activeProvider: ProviderID;
  providers: Partial<ProviderConfigMap>;
}

// ─── OCR output ───────────────────────────────────────────────────────────────

export interface OCRExtraction {
  date: string;
  entries: JournalEntry[];
  rawText: string;
  confidence: number;
}

export interface JournalEntry {
  id?: string;
  timestamp: string;
  text: string;
}

// ─── Library ──────────────────────────────────────────────────────────────────

export interface ScannedPage {
  id: string;
  title: string;
  tags: string[];
  extraction: OCRExtraction;
  createdAt: string;
  updatedAt: string;
}

// ─── Errors ───────────────────────────────────────────────────────────────────

export interface OCRError {
  code: 'format-unsupported' | 'file-too-large' | 'ocr-failed' | 'backend-unreachable';
  message: string;
}
```

- [ ] **Step 3: Run TypeScript build to check**

```bash
pnpm run build 2>&1 | head -40
```

Expected: Errors only from files that still import from the old `geminiOcr.ts` / `backendOcr.ts` / `SettingsModal.tsx` — those are fine, they'll be fixed in later tasks.

- [ ] **Step 4: Run tests**

```bash
pnpm run test
```

Expected: All passing.

- [ ] **Step 5: Commit**

```bash
git add src/constants/index.ts src/types/index.ts
git commit -m "feat: add ROUTE_SETTINGS, re-export OCRConfig from ocr/types"
```

---

## Task 9: Rewrite useOCRConfig

**Files:**
- Modify: `src/hooks/useOCRConfig.ts`
- Create: `src/test/useOCRConfig.test.ts`

- [ ] **Step 1: Write failing tests**

Create `src/test/useOCRConfig.test.ts`:

```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useOCRConfig } from '../hooks/useOCRConfig';

describe('useOCRConfig', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('returns default config when storage is empty', () => {
    const { result } = renderHook(() => useOCRConfig());
    expect(result.current.config.activeProvider).toBe('gemini');
    expect(result.current.config.providers.gemini?.model).toBe('gemini-2.5-flash');
  });

  it('falls back to default when localStorage contains malformed JSON', () => {
    localStorage.setItem('journal-digitizer-ocr-config', 'not-json{{');
    const { result } = renderHook(() => useOCRConfig());
    expect(result.current.config.activeProvider).toBe('gemini');
  });

  it('falls back to default when stored value has unrecognised shape', () => {
    localStorage.setItem(
      'journal-digitizer-ocr-config',
      JSON.stringify({ method: 'gemini', geminiModel: 'old-model' })
    );
    const { result } = renderHook(() => useOCRConfig());
    expect(result.current.config.activeProvider).toBe('gemini');
  });

  it('stores API keys in sessionStorage on setConfig', () => {
    const { result } = renderHook(() => useOCRConfig());
    act(() => {
      result.current.setConfig({
        activeProvider: 'gemini',
        providers: { gemini: { apiKey: 'AIza-test-key', model: 'gemini-2.5-flash' } },
      });
    });
    expect(sessionStorage.getItem('session:ocr:gemini')).toBe('AIza-test-key');
  });

  it('does not write API keys to localStorage', () => {
    const { result } = renderHook(() => useOCRConfig());
    act(() => {
      result.current.setConfig({
        activeProvider: 'gemini',
        providers: { gemini: { apiKey: 'AIza-test-key', model: 'gemini-2.5-flash' } },
      });
    });
    const stored = JSON.parse(localStorage.getItem('journal-digitizer-ocr-config')!);
    expect(stored.providers.gemini.apiKey).toBe('');
  });

  it('merges sessionStorage keys back into config on load', () => {
    localStorage.setItem(
      'journal-digitizer-ocr-config',
      JSON.stringify({ activeProvider: 'openai', providers: { openai: { apiKey: '', model: 'gpt-4o-mini' } } })
    );
    sessionStorage.setItem('session:ocr:openai', 'sk-loaded-key');
    const { result } = renderHook(() => useOCRConfig());
    expect(result.current.config.providers.openai?.apiKey).toBe('sk-loaded-key');
  });
});
```

- [ ] **Step 2: Run to confirm they fail**

```bash
pnpm run test -- src/test/useOCRConfig.test.ts
```

Expected: Failures — old hook doesn't have the new shape.

- [ ] **Step 3: Rewrite `src/hooks/useOCRConfig.ts`**

```typescript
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
```

- [ ] **Step 4: Run tests**

```bash
pnpm run test -- src/test/useOCRConfig.test.ts
```

Expected: 6 passing.

- [ ] **Step 5: Run all tests**

```bash
pnpm run test
```

Expected: All passing.

- [ ] **Step 6: Commit**

```bash
git add src/hooks/useOCRConfig.ts src/test/useOCRConfig.test.ts
git commit -m "feat: rewrite useOCRConfig for multi-provider per-key sessionStorage"
```

---

## Task 10: Update DigitizeModal and delete old OCR files

**Files:**
- Modify: `src/components/DigitizeModal.tsx`
- Delete: `src/lib/geminiOcr.ts`, `src/lib/backendOcr.ts`

- [ ] **Step 1: Update `src/components/DigitizeModal.tsx`**

Replace the two OCR imports and the dispatch block. Change lines 3-5 from:

```typescript
import type { OCRExtraction, OCRError, OCRConfig } from '../types';
import { runGeminiOCR } from '../lib/geminiOcr';
import { runBackendOCR } from '../lib/backendOcr';
```

to:

```typescript
import type { OCRExtraction, OCRError, OCRConfig } from '../types';
import { runOCR } from '../lib/ocr/runOCR';
```

Then in `handleImageSelected`, replace the entire dispatch block:

```typescript
// Before:
const result =
  ocrConfig.method === 'backend-api' && ocrConfig.backendUrl
    ? await runBackendOCR(file, ocrConfig.backendUrl)
    : await runGeminiOCR(file, ocrConfig.geminiApiKey ?? '', ocrConfig.geminiModel);

// After:
const result = await runOCR(file, ocrConfig);
```

- [ ] **Step 2: Delete the old OCR files**

```bash
rm src/lib/geminiOcr.ts src/lib/backendOcr.ts
```

- [ ] **Step 3: Run TypeScript build**

```bash
pnpm run build 2>&1 | head -40
```

Expected: Errors only from `SettingsModal.tsx` and `App.tsx` (still importing the old modal) — those are fine.

- [ ] **Step 4: Run tests**

```bash
pnpm run test
```

Expected: All passing.

- [ ] **Step 5: Commit**

```bash
git add src/components/DigitizeModal.tsx
git rm src/lib/geminiOcr.ts src/lib/backendOcr.ts
git commit -m "feat: replace DigitizeModal dispatch with runOCR, delete old OCR files"
```

---

## Task 11: App routing — add /settings, remove modal

**Files:**
- Modify: `src/App.tsx`
- Delete: `src/components/SettingsModal.tsx` (after confirming SettingsPage exists in Task 13 — skip this deletion for now, just remove the render from App.tsx)

- [ ] **Step 1: Rewrite `src/App.tsx`**

```typescript
import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useOCRConfig } from './hooks/useOCRConfig';
import { useScannedPages } from './hooks/useScannedPages';
import { Dashboard } from './components/Dashboard';
import { DigitizeModal } from './components/DigitizeModal';
import { LibraryPage } from './components/LibraryPage';
import type { OCRExtraction } from './types';
import { ROUTE_HOME, ROUTE_LIBRARY, ROUTE_SETTINGS } from './constants';
import './App.css';

function App() {
  const ocrConfig = useOCRConfig();
  const scannedPages = useScannedPages();
  const [showDigitizeModal, setShowDigitizeModal] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const handleSaveScan = (extraction: OCRExtraction, title: string, tags: string[]) => {
    scannedPages.addPage(extraction, title, tags);
    setShowDigitizeModal(false);
    navigate(ROUTE_LIBRARY);
  };

  return (
    <div className="app">
      {pathname === ROUTE_LIBRARY ? (
        <LibraryPage
          pages={scannedPages.pages}
          onBackHome={() => navigate(ROUTE_HOME)}
          onDigitizeClick={() => setShowDigitizeModal(true)}
          onSettingsClick={() => navigate(ROUTE_SETTINGS)}
          onUpdatePage={scannedPages.updatePage}
          onDeletePage={scannedPages.deletePage}
        />
      ) : pathname === ROUTE_SETTINGS ? (
        // SettingsPage added in Task 13
        <div style={{ padding: '2rem' }}>Settings coming soon…</div>
      ) : (
        <Dashboard
          onDigitizeClick={() => setShowDigitizeModal(true)}
          onLibraryClick={() => navigate(ROUTE_LIBRARY)}
          onSettingsClick={() => navigate(ROUTE_SETTINGS)}
        />
      )}

      <DigitizeModal
        isOpen={showDigitizeModal}
        ocrConfig={ocrConfig.config}
        onSaveScan={handleSaveScan}
        onClose={() => setShowDigitizeModal(false)}
      />
    </div>
  );
}

export default App;
```

- [ ] **Step 2: Run TypeScript build**

```bash
pnpm run build 2>&1 | head -40
```

Expected: Build succeeds (SettingsModal import removed, placeholder route in place).

- [ ] **Step 3: Run tests**

```bash
pnpm run test
```

Expected: All passing.

- [ ] **Step 4: Commit**

```bash
git add src/App.tsx
git commit -m "feat: add /settings route placeholder, wire settings navigation"
```

---

## Task 12: Update Dashboard and LibraryPage settings navigation

Both components already receive `onSettingsClick: () => void` as a prop — the callback is now passed from App as `() => navigate(ROUTE_SETTINGS)` (done in Task 11). **No changes needed to these files** — the prop interface is unchanged.

Verify this is correct:

- [ ] **Step 1: Confirm Dashboard still compiles**

```bash
pnpm run build 2>&1 | grep -i "Dashboard\|Library"
```

Expected: No errors for these two files.

- [ ] **Step 2: Confirm settings button works in dev**

```bash
pnpm run dev
```

Open `http://localhost:5173/Interlude/`. Click the settings icon in the header. Confirm the URL changes to `#/settings` and the placeholder "Settings coming soon…" text appears.

- [ ] **Step 3: Stop dev server, commit note**

No code change in this task — navigation already wired via props in Task 11.

---

## Task 13: SettingsPage component and CSS

**Files:**
- Create: `src/components/SettingsPage.tsx`
- Modify: `src/App.css`
- Modify: `src/App.tsx` (swap placeholder for real component)
- Delete: `src/components/SettingsModal.tsx`

- [ ] **Step 1: Add settings styles to `src/App.css`**

Append to the end of `src/App.css`:

```css
/* ── Settings Page ───────────────────────────────────────────────────────────── */

.settings-page {
  position: relative;
  min-height: 100vh;
  display: grid;
  grid-template-rows: auto 1fr;
}

.settings-content {
  max-width: 680px;
  margin: 0 auto;
  padding: clamp(1rem, 4vw, 2.5rem);
}

.settings-page-title {
  margin-bottom: 1.75rem;
}

.settings-page-title h2 {
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--ink);
  letter-spacing: -0.02em;
  margin-top: 0.25rem;
}

.settings-tabs {
  display: flex;
  border-bottom: 1px solid var(--line);
  margin-bottom: 1.75rem;
  gap: 0;
}

.settings-tab {
  padding: 0.5rem 1rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--muted);
  border: none;
  border-bottom: 2px solid transparent;
  margin-bottom: -1px;
  background: none;
  cursor: pointer;
  transition: color 150ms ease, border-color 150ms ease;
}

.settings-tab:hover {
  color: var(--ink);
}

.settings-tab.active {
  color: var(--green);
  border-bottom-color: var(--green);
}

.provider-section-label {
  font-size: 0.5625rem;
  color: var(--muted);
  letter-spacing: 0.1em;
  text-transform: uppercase;
  margin-bottom: 0.75rem;
}

.provider-grid {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-bottom: 1.5rem;
}

.provider-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.375rem;
  padding: 0.75rem 0.875rem;
  min-width: 68px;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: 10px;
  cursor: pointer;
  transition: border-color 150ms ease, background 150ms ease;
}

.provider-card:hover {
  border-color: rgba(49, 95, 82, 0.4);
}

.provider-card.selected {
  background: rgba(49, 95, 82, 0.07);
  border-color: var(--green);
  border-width: 1.5px;
}

.provider-card__icon {
  width: 32px;
  height: 32px;
  border-radius: 7px;
  background: var(--linen);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--green);
}

.provider-card.selected .provider-card__icon {
  background: rgba(49, 95, 82, 0.12);
}

.provider-card__label {
  font-size: 0.5625rem;
  font-weight: 600;
  color: var(--muted);
}

.provider-card.selected .provider-card__label {
  color: var(--green);
}

.provider-info-card {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  background: var(--paper-strong);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 0.875rem 1rem;
  margin-bottom: 1.5rem;
}

.provider-info-card__icon {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  background: rgba(49, 95, 82, 0.1);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--green);
  flex-shrink: 0;
}

.provider-info-card__name {
  color: var(--ink);
  font-size: 0.8125rem;
  font-weight: 600;
}

.provider-info-card__tagline {
  color: var(--muted);
  font-size: 0.6875rem;
  margin-top: 0.125rem;
}

.cors-warning {
  background: rgba(154, 79, 51, 0.07);
  border: 1px solid rgba(154, 79, 51, 0.25);
  border-radius: 8px;
  padding: 0.75rem 0.875rem;
  margin-bottom: 1.25rem;
  display: flex;
  gap: 0.625rem;
  align-items: flex-start;
}

.cors-warning__title {
  color: var(--rust);
  font-size: 0.6875rem;
  font-weight: 700;
  margin-bottom: 0.2rem;
}

.cors-warning__body {
  color: var(--muted);
  font-size: 0.6875rem;
  line-height: 1.5;
}

.provider-form {
  display: flex;
  flex-direction: column;
  gap: 1.125rem;
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.form-field-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.form-field-label {
  color: var(--muted);
  font-size: 0.6875rem;
  font-weight: 600;
}

.form-help {
  color: var(--muted);
  font-size: 0.625rem;
  opacity: 0.7;
}

.provider-form-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.75rem;
  padding-top: 0.25rem;
}

.settings-saved {
  font-size: 0.6875rem;
  color: var(--success);
  font-weight: 600;
}

.settings-connection-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.settings-connection-ok {
  font-size: 0.6875rem;
  color: var(--success);
}

.settings-connection-fail {
  font-size: 0.6875rem;
  color: var(--danger);
}

.field-link {
  color: var(--green);
  font-size: 0.625rem;
  text-decoration: none;
}

.field-link:hover {
  text-decoration: underline;
}

.icon-button.active {
  border-color: rgba(49, 95, 82, 0.4);
  background: var(--paper-strong);
  color: var(--green);
}
```

- [ ] **Step 2: Create `src/components/SettingsPage.tsx`**

```typescript
import { useState } from 'react';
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
import { ollamaProvider } from '../lib/ocr/providers/ollama';
import { ROUTE_HOME, ROUTE_LIBRARY, COPY_FEEDBACK_MS } from '../constants';
import { PenIcon, BookIcon, SettingsIcon } from './icons';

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
    if (activeId !== 'ollama') return;
    const cfg = (localConfig.providers.ollama ?? ollamaProvider.defaultConfig) as ProviderConfigMap['ollama'];
    setTesting(true);
    const ok = await ollamaProvider.testConnection!(cfg);
    setTestResult(ok ? 'ok' : 'fail');
    setTesting(false);
  };

  const handleSave = () => {
    onSave(localConfig);
    setSaved(true);
    setTimeout(() => setSaved(false), COPY_FEEDBACK_MS);
  };

  const isOllama = activeId === 'ollama';
  const ollamaCfg = activeCfg as ProviderConfigMap['ollama'];
  const apiKeyCfg = activeCfg as ProviderConfigMap['gemini'];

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
```

- [ ] **Step 3: Update `src/App.tsx` to use SettingsPage**

Replace the placeholder `{pathname === ROUTE_SETTINGS ? ...}` block with:

```typescript
import { SettingsPage } from './components/SettingsPage';

// inside JSX:
} : pathname === ROUTE_SETTINGS ? (
  <SettingsPage
    config={ocrConfig.config}
    onSave={ocrConfig.setConfig}
  />
) : (
```

- [ ] **Step 4: Delete `src/components/SettingsModal.tsx`**

```bash
rm src/components/SettingsModal.tsx
```

- [ ] **Step 5: Run TypeScript build**

```bash
pnpm run build 2>&1 | head -40
```

Expected: Clean build (0 errors).

- [ ] **Step 6: Run tests**

```bash
pnpm run test
```

Expected: All passing.

- [ ] **Step 7: Commit**

```bash
git add src/components/SettingsPage.tsx src/App.css src/App.tsx
git rm src/components/SettingsModal.tsx
git commit -m "feat: add SettingsPage with provider registry UI, replace SettingsModal"
```

---

## Task 14: Manual smoke test

- [ ] **Step 1: Start dev server**

```bash
pnpm run dev
```

- [ ] **Step 2: Verify settings navigation**

Open `http://localhost:5173/Interlude/`. Click the settings gear icon. Confirm:
- URL changes to `#/settings`
- Settings page renders with provider icon grid
- All 5 providers appear: Gemini, OpenAI, Claude, OpenRouter, Ollama
- Settings button in header shows green/active state

- [ ] **Step 3: Test provider switching**

Click each provider card. Confirm:
- Selected card highlights (green border)
- Info card below updates to show the selected provider
- Claude shows the amber CORS warning banner
- Ollama shows Base URL + Model fields + Test Connection button
- Other providers show API Key + Model fields

- [ ] **Step 4: Test field persistence**

1. Select Gemini, type a fake API key, click Save Settings — "Saved!" appears
2. Switch to OpenAI, type a key, Save
3. Switch back to Gemini — the previously typed key is still there (non-destructive switching)

- [ ] **Step 5: Test Digitize flow still works**

Go back to Dashboard (`/`). Click "Digitize Page". Confirm the upload modal opens. (No API key is configured, so scanning will show an error — that's expected.)

- [ ] **Step 6: Run linter**

```bash
pnpm run lint
```

Expected: No errors.

- [ ] **Step 7: Final test run**

```bash
pnpm run test
```

Expected: All passing.

- [ ] **Step 8: Final commit**

```bash
git add -A
git commit -m "chore: settings page revamp complete — smoke tested"
```
