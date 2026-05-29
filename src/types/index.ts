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
