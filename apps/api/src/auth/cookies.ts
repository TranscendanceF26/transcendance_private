// main.ts is platform's, so we don't add cookie-parser: we read the header ourselves.
export function readCookie(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) {
      try {
        return decodeURIComponent(part.slice(i + 1).trim());
      } catch {
        return null; // malformed %-encoding: treat as no cookie (the guard answers 401), never a 500
      }
    }
  }
  return null;
}
