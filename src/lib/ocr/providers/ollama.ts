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
