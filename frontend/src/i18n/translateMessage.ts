import i18n from '@/i18n';

/**
 * Translates a stored user-facing message into the current language.
 *
 * Many screens store an error or status message in state before rendering it.
 * A stored string may be:
 * - a translation key (English source sentence or semantic key),
 * - an English or Vietnamese translation value produced earlier by `i18n.t`,
 * - an interpolated translation such as "Email must be 50 characters or fewer.",
 * - a raw server message that is not part of our dictionaries.
 *
 * Keys and known translations are re-translated on render, so switching the
 * language updates existing notices immediately. Unknown server messages are
 * returned unchanged.
 */

interface ExactEntry {
  key: string;
  params?: Record<string, string | number>;
}

interface TemplateEntry {
  key: string;
  baseKey: string;
  vars: string[];
  regex: RegExp;
  literalLength: number;
}

const PLACEHOLDER = /\{\{\s*([\w]+)\s*\}\}/g;
const PLURAL_KEY = /^(.*)_(one|other)$/;
const MAX_DEPTH = 3;

let built = false;
const keys = new Set<string>();
const exact = new Map<string, ExactEntry>();
const templates: TemplateEntry[] = [];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function countLiteralCharacters(template: string): number {
  return template.replace(PLACEHOLDER, '').replace(/[^\p{L}\p{N}]/gu, '').length;
}

function addEntry(key: string, value: string): void {
  if (!value) return;
  keys.add(key);
  const plural = key.match(PLURAL_KEY);
  const baseKey = plural ? plural[1] : key;
  const implicitCount = plural ? (plural[2] === 'one' ? 1 : 2) : undefined;

  if (!value.includes('{{')) {
    if (!exact.has(value)) {
      exact.set(value, implicitCount === undefined ? { key } : { key: baseKey, params: { count: implicitCount } });
    }
    return;
  }

  const vars: string[] = [];
  let source = '';
  let last = 0;
  for (const match of value.matchAll(PLACEHOLDER)) {
    const index = match.index ?? 0;
    source += `${escapeRegex(value.slice(last, index))}(.+?)`;
    vars.push(match[1]);
    last = index + match[0].length;
  }
  source += escapeRegex(value.slice(last));

  // Skip generic templates such as "{{seconds}}s" to avoid false matches.
  const literalLength = countLiteralCharacters(value);
  if (literalLength < 6) return;

  templates.push({
    key,
    baseKey,
    vars,
    regex: new RegExp(`^${source}$`),
    literalLength,
  });
}

function build(): void {
  if (built) return;
  built = true;
  for (const language of ['en', 'vi']) {
    const bundle = i18n.getResourceBundle(language, 'translation') as Record<string, unknown> | undefined;
    if (!bundle || typeof bundle !== 'object') continue;
    for (const [key, value] of Object.entries(bundle)) {
      if (typeof value === 'string') addEntry(key, value);
    }
  }
  // Longer literal text is more specific; try it before short templates.
  templates.sort((a, b) => b.literalLength - a.literalLength);
}

function interpolateParams(template: TemplateEntry, raw: string[]): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  template.vars.forEach((name, index) => {
    const value = raw[index] ?? '';
    if (name === 'count' && /^\d+$/.test(value)) {
      params[name] = Number(value);
    } else {
      params[name] = translate(value, 1);
    }
  });
  const plural = template.key.match(PLURAL_KEY);
  if (plural && params.count === undefined) {
    params.count = plural[2] === 'one' ? 1 : 2;
  }
  return params;
}

function translate(message: string | null | undefined, depth: number): string {
  if (!message) return message ?? '';
  build();

  if (keys.has(message)) return i18n.t(message);

  const exactEntry = exact.get(message);
  if (exactEntry) {
    return exactEntry.params ? i18n.t(exactEntry.key, exactEntry.params) : i18n.t(exactEntry.key);
  }

  if (depth < MAX_DEPTH) {
    for (const template of templates) {
      const match = template.regex.exec(message);
      if (!match) continue;
      return i18n.t(template.baseKey, interpolateParams(template, match.slice(1)));
    }
  }

  return message;
}

export function translateMessage(message: string | null | undefined): string {
  return translate(message, 0);
}
