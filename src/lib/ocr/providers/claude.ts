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
