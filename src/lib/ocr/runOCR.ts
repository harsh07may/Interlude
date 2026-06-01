import type { OCRExtraction } from '../../types';
import type { OCRConfig } from './types';
import type { Provider } from './types';
import { PROVIDERS } from './registry';

export function runOCR(image: File, config: OCRConfig): Promise<OCRExtraction> {
  const provider = PROVIDERS[config.activeProvider] as Provider<typeof config.activeProvider>;
  const cfg = config.providers[config.activeProvider];
  const err = provider.validateConfig(cfg ?? {});
  if (err) return Promise.reject(err);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (provider as Provider<any>).run(image, cfg ?? provider.defaultConfig);
}
