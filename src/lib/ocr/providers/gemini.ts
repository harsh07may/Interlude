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
