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
