export const OCR_PROMPT = `Transcribe all text from this handwritten journal page.
Output format — one entry per line:
  HH:MM - text content
If there is a date header at the top, put it on the first line before the entries.
Output only the transcribed text. No commentary, no markdown, no extra formatting.`;

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
