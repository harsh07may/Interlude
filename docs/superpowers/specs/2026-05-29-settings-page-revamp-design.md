# Settings Page Revamp — Design Spec

**Date:** 2026-05-29  
**Status:** Approved

---

## Overview

Replace the `SettingsModal` overlay with a full `/settings` page. Introduce a provider registry so each AI provider (Gemini, OpenAI, Claude, OpenRouter, Ollama) is a self-contained module. Remove the `backend-api` method entirely; Ollama replaces it for local inference.

---

## 1. Type System

### New file: `src/lib/ocr/types.ts`

All OCR-specific types move here. `OCRExtraction`, `JournalEntry`, `OCRError` stay in `src/types/index.ts`. `BackendOCRResponse` is deleted.

```ts
export type ProviderID = 'gemini' | 'openai' | 'claude' | 'openrouter' | 'ollama';

export type ProviderConfigMap = {
  gemini:     { apiKey: string; model: string };
  openai:     { apiKey: string; model: string };
  claude:     { apiKey: string; model: string };
  openrouter: { apiKey: string; model: string };
  ollama:     { baseUrl: string; model: string };  // no apiKey
};

export interface OCRConfig {
  activeProvider: ProviderID;
  providers: Partial<ProviderConfigMap>;
}

export interface Provider<ID extends ProviderID = ProviderID> {
  id: ID;
  label: string;
  tagline: string;
  corsNote?: string;                                         // shown as warning banner
  defaultConfig: ProviderConfigMap[ID];
  run(image: File, config: ProviderConfigMap[ID]): Promise<OCRExtraction>;
  validateConfig(config: Partial<ProviderConfigMap[ID]>): OCRError | null;
  testConnection?(config: ProviderConfigMap[ID]): Promise<boolean>; // Ollama only
}
```

---

## 2. Provider Registry

### File structure

```
src/lib/ocr/
  types.ts
  registry.ts
  runOCR.ts
  providers/
    gemini.ts
    openai.ts
    claude.ts
    openrouter.ts
    ollama.ts
```

### `registry.ts`

```ts
export const PROVIDERS = { gemini, openai, claude, openrouter, ollama };
export const PROVIDER_LIST = Object.values(PROVIDERS);
```

The registry is the only place provider IDs are enumerated. UI and dispatch consume `PROVIDER_LIST` — no hardcoded provider lists anywhere else.

### `runOCR.ts`

```ts
export function runOCR(image: File, config: OCRConfig): Promise<OCRExtraction> {
  const provider = PROVIDERS[config.activeProvider];
  const cfg = config.providers[config.activeProvider];
  const err = provider.validateConfig(cfg ?? {});
  if (err) throw err;
  return provider.run(image, cfg!);
}
```

---

## 3. Provider API Details

| Provider | Endpoint | Auth | Vision format | Default model |
|----------|----------|------|---------------|---------------|
| Gemini | `generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` | `x-goog-api-key` | `inline_data` base64 | `gemini-2.5-flash` |
| OpenAI | `api.openai.com/v1/chat/completions` | `Authorization: Bearer` | `image_url` data URI | `gpt-4o-mini` |
| Claude | `api.anthropic.com/v1/messages` | `x-api-key` + `anthropic-version: 2023-06-01` | base64 source block | `claude-3-5-haiku-20241022` |
| OpenRouter | `openrouter.ai/api/v1/chat/completions` | `Authorization: Bearer` | same as OpenAI | `google/gemini-flash-1.5` |
| Ollama | `{baseUrl}/api/chat` | none | `images` array (base64) | `llava` |

**OpenRouter extras:** add headers `HTTP-Referer: https://harsh07may.github.io/Interlude/` and `X-Title: Interlude`.

**Ollama `testConnection`:** `GET {baseUrl}/api/tags` — succeeds if response is ok.

### CORS constraint

Claude's API (`api.anthropic.com`) does not send CORS headers — direct browser requests are blocked. The provider is fully implemented; a warning banner is shown in the UI. Users who want Claude models without a CORS proxy can use OpenRouter, which carries Claude models and supports browser requests.

All other providers support direct browser fetch.

---

## 4. Config Persistence (`useOCRConfig` rewrite)

**`localStorage`** stores config without API keys:
```json
{
  "activeProvider": "gemini",
  "providers": {
    "gemini":     { "model": "gemini-2.5-flash" },
    "openai":     { "model": "gpt-4o-mini" },
    "ollama":     { "baseUrl": "http://localhost:11434", "model": "llava" }
  }
}
```

**`sessionStorage`** stores each API key under its own key (cleared on tab close):
- `session:ocr:gemini`
- `session:ocr:openai`
- `session:ocr:claude`
- `session:ocr:openrouter`

On load: read localStorage config, then merge sessionStorage keys back into providers.

**No migration needed** — app is not live. If stored value doesn't match the new shape, fall back to `DEFAULT_CONFIG`.

---

## 5. Settings Page

### Route

```ts
ROUTE_SETTINGS = '/settings'   // added to src/constants/index.ts
```

### Component: `src/components/SettingsPage.tsx`

Full page, consistent header with Dashboard/LibraryPage. Settings button in header is highlighted (active state) when on `/settings`.

**Layout:**
1. Page title with eyebrow ("Configuration / Settings")
2. Tab bar — single "AI Provider" tab for now
3. Provider icon grid — rendered from `PROVIDER_LIST`, one card per provider
4. Selected provider info card (icon + label + tagline)
5. Config form — fields vary by provider:
   - **API key providers** (Gemini, OpenAI, Claude, OpenRouter): password input + model text input + "Get a key" link
   - **Ollama**: base URL text input + model text input + "Test Connection" button
   - **Claude only**: amber CORS warning banner above the form
6. "Save Settings" button (explicit save, not auto-save on blur)

---

## 6. Changes to Existing Files

### Modified

| File | Change |
|------|--------|
| `src/types/index.ts` | Remove `BackendOCRResponse`. Re-export `OCRConfig` from `src/lib/ocr/types.ts` so existing consumers keep their import paths unchanged. |
| `src/constants/index.ts` | Add `ROUTE_SETTINGS`. Add provider default models/URLs. Remove `GEMINI_API_BASE_URL`, `GEMINI_DEFAULT_MODEL`, `QUOTA_BLOCKED_MODELS` (move into `providers/gemini.ts`). |
| `src/hooks/useOCRConfig.ts` | Full rewrite — new shape, per-key sessionStorage, no migration. |
| `src/App.tsx` | Remove `showSettingsModal` state and `<SettingsModal>`. Add `/settings` route. Settings button navigates to `ROUTE_SETTINGS`. |
| `src/components/DigitizeModal.tsx` | Replace if-else dispatch with `runOCR(file, ocrConfig)`. |
| `src/components/Dashboard.tsx` | Settings icon button navigates to `/settings` instead of opening modal. |
| `src/components/LibraryPage.tsx` | Same settings button change. |
| `src/main.tsx` | No change expected. |

### Deleted

- `src/lib/geminiOcr.ts` — replaced by `src/lib/ocr/providers/gemini.ts`
- `src/lib/backendOcr.ts` — replaced by `src/lib/ocr/providers/ollama.ts`
- `src/components/SettingsModal.tsx` — replaced by `src/components/SettingsPage.tsx`

### New

- `src/lib/ocr/types.ts`
- `src/lib/ocr/registry.ts`
- `src/lib/ocr/runOCR.ts`
- `src/lib/ocr/providers/gemini.ts`
- `src/lib/ocr/providers/openai.ts`
- `src/lib/ocr/providers/claude.ts`
- `src/lib/ocr/providers/openrouter.ts`
- `src/lib/ocr/providers/ollama.ts`
- `src/components/SettingsPage.tsx`

---

## 7. Out of Scope

- Additional settings tabs (Display, About) — deferred
- Model dropdown / model list fetching — free-text input for all providers
- Proxy configuration for Claude — user responsibility
