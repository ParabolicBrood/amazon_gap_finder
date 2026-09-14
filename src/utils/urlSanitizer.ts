export function sanitizeEvidenceLink(linkStr: string): string | null {
  const trimmed = linkStr.trim();
  if (!trimmed) return null;
  try {
    if (/^[a-z0-9+.-]+:/i.test(trimmed)) {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.toString();
      }
      return null;
    }
    const parsed = new URL(`https://${trimmed}`);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
