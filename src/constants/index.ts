// ─── Storage ──────────────────────────────────────────────────────────────────

export const STORAGE_KEY_OCR_CONFIG = 'journal-digitizer-ocr-config';
export const STORAGE_KEY_PAGES = 'journal-digitizer-scanned-pages';

// ─── Routes ───────────────────────────────────────────────────────────────────

export const ROUTE_HOME = '/';
export const ROUTE_LIBRARY = '/library';
export const ROUTE_SETTINGS = '/settings';
export const ROUTE_CHANGELOG = '/changelog';

// ─── File Upload ──────────────────────────────────────────────────────────────

export const ACCEPTED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'application/pdf',
] as const;

/** 10 MB */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

// ─── OCR ──────────────────────────────────────────────────────────────────────

/** Placeholder confidence value returned by the parser (not computed per-image). */
export const DEFAULT_OCR_CONFIDENCE = 0.85;

// ─── UI ───────────────────────────────────────────────────────────────────────

/** Duration (ms) the "Copied!" feedback badge is shown. */
export const COPY_FEEDBACK_MS = 2000;

export const DEFAULT_PAGE_TITLE = 'Untitled page';

export const ANIM_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
