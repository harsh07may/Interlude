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
