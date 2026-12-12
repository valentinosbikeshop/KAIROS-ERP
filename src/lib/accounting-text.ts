/**
 * Sanitizes accounting text for safe storage and Excel/CSV export.
 * Strips ASCII control chars and leading spreadsheet formula prefixes (=, +, -, @, \t, \r)
 * to prevent CSV/Excel Formula Injection.
 */
export function sanitizeAccountingText(raw: string, maxLen = 140): string {
  if (typeof raw !== 'string') return '';
  // Replace control characters (0x00-0x1F, 0x7F) with spaces and trim
  let clean = raw.replace(/[\x00-\x1F\x7F]+/g, ' ').trim();
  // Strip any leading formula trigger characters repeatedly
  clean = clean.replace(/^[=+\-@\t\r]+/, '').trim();
  // Re-check in case whitespace exposed another formula prefix
  while (/^[=+\-@\t\r]/.test(clean)) {
    clean = clean.slice(1).trim();
  }
  if (maxLen > 0 && clean.length > maxLen) {
    clean = clean.slice(0, maxLen).trim();
  }
  return clean;
}
