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
