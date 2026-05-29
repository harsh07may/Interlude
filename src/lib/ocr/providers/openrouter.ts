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
