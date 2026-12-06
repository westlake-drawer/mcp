import type {IndexEntry, LearningPath} from './schema.js';

export interface SearchFilters {
  subject?: string;
  course?: string;
  kind?: string;
}

export interface SearchOptions {
  limit?: number;
  filters?: SearchFilters;
}

export interface ScoredEntry {
  entry: IndexEntry;
  score: number;
}

export interface NormalizedQuery {
  /** Lowercase latin-ish tokens. */
  terms: string[];
  /** True when the query contains CJK characters (query answered in zh). */
  hasCjk: boolean;
}

const CJK_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;

export function normalizeQuery(query: string): NormalizedQuery {
  const lowered = query.toLowerCase();
  const hasCjk = CJK_RE.test(lowered);
  const terms = lowered
    .replace(/[^\p{L}\p{N}+#.\s-]/gu, ' ')
    .split(/\s+/)
    .filter((term) => term.length > 0);
  return {terms, hasCjk};
}

/** Field weights: where a match is found matters. */
const FIELD_WEIGHTS = {
  title: 8,
  course: 4,
  subject: 3,
  description: 2,
  repo: 2,
  path: 1.5,
  group: 1,
} as const;

interface FieldSet {
  text: Record<keyof typeof FIELD_WEIGHTS, string>;
  /** CJK character bigrams per field, computed lazily. */
  bigrams?: Map<keyof typeof FIELD_WEIGHTS, Set<string>>;
}

function entryFields(entry: IndexEntry): FieldSet {
  const description = [entry.description, entry.descriptionZh].filter(Boolean).join(' ').toLowerCase();
  return {
    text: {
      title: entry.title.toLowerCase(),
      course: (entry.course ?? '').toLowerCase(),
      subject: (entry.subject ?? '').toLowerCase(),
      description,
      repo: (entry.repo ?? '').toLowerCase(),
      path: `${entry.url} ${entry.path ?? ''}`.toLowerCase(),
      group: (entry.group ?? '').toLowerCase(),
    },
  };
}

function cjkBigrams(text: string): Set<string> {
  // Bigrams are computed inside contiguous CJK runs only, so characters
  // separated by spaces or latin text never pair up into accidental grams.
  const grams = new Set<string>();
  let run = '';
  const flush = () => {
    const chars = [...run];
    for (let i = 0; i + 1 < chars.length; i++) {
      grams.add(chars[i]! + chars[i + 1]!);
    }
    run = '';
  };
  for (const ch of text) {
    if (CJK_RE.test(ch)) run += ch;
    else flush();
  }
  flush();
  return grams;
}

function withBigrams(fields: FieldSet): FieldSet {
  if (fields.bigrams) return fields;
  const bigrams = new Map<keyof typeof FIELD_WEIGHTS, Set<string>>();
  for (const key of Object.keys(fields.text) as (keyof typeof FIELD_WEIGHTS)[]) {
    const grams = cjkBigrams(fields.text[key]!);
    if (grams.size > 0) bigrams.set(key, grams);
  }
  return {...fields, bigrams};
}

/** Score one term against one entry. Returns 0 when the term does not match. */
function scoreTerm(term: string, fields: FieldSet): number {
  const latin = !CJK_RE.test(term);
  let best = 0;

  if (latin) {
    for (const key of Object.keys(fields.text) as (keyof typeof FIELD_WEIGHTS)[]) {
      const text = fields.text[key]!;
      const words = text.split(/[^a-z0-9+#.]+/);
      if (words.some((word) => word === term)) {
        // Whole-word match: strongest signal.
        best = Math.max(best, FIELD_WEIGHTS[key]);
        continue;
      }
      // Word-prefix match ("calc" -> "calculus"): a real head-start hit,
      // ranks above a match buried inside a word.
      if (term.length >= 3 && words.some((word) => word.startsWith(term))) {
        best = Math.max(best, FIELD_WEIGHTS[key] * 0.6);
        continue;
      }
      // Substring inside a word ("ctor" -> "vector"): weakest latin signal.
      if (text.includes(term)) {
        best = Math.max(best, FIELD_WEIGHTS[key] * 0.5);
      }
    }
    return best;
  }

  // CJK term: bigram coverage weighted by field weight.
  const grams = cjkBigrams(term);
  if (grams.size === 0) {
    // Single CJK character: bigrams cannot represent it, so fall back to
    // substring containment and let one-character queries still work.
    for (const key of Object.keys(fields.text) as (keyof typeof FIELD_WEIGHTS)[]) {
      if (fields.text[key]!.includes(term)) {
        best = Math.max(best, FIELD_WEIGHTS[key] * 0.5);
      }
    }
    return best;
  }
  const bag = withBigrams(fields);
  for (const [key, fieldGrams] of bag.bigrams ?? []) {
    let covered = 0;
    for (const gram of grams) {
      if (fieldGrams.has(gram)) covered++;
    }
    if (covered > 0) {
      best = Math.max(best, FIELD_WEIGHTS[key] * (covered / grams.size));
    }
  }
  return best;
}

export function matchesFilters(entry: IndexEntry, filters: SearchFilters | undefined): boolean {
  if (!filters) return true;
  const eq = (a: string | undefined, b: string | undefined) =>
    (a ?? '').toLowerCase() === (b ?? '').toLowerCase();
  if (filters.subject !== undefined && !eq(entry.subject, filters.subject)) return false;
  if (filters.course !== undefined && !eq(entry.course, filters.course)) return false;
  if (filters.kind !== undefined && !eq(entry.kind, filters.kind)) return false;
  return true;
}

export interface SearchOutcome {
  /** Matches after ranking, before `limit` is applied. */
  total: number;
  results: ScoredEntry[];
}

/**
 * Weighted search across index entries.
 *
 * Semantics: every term must match (AND); if that yields nothing,
 * fall back to ranking entries that match any term (OR).
 * A query with no usable terms (e.g. "" or "!!!") matches nothing.
 */
export function searchEntries(entries: IndexEntry[], query: string, options: SearchOptions = {}): SearchOutcome {
  const {terms} = normalizeQuery(query);
  const limit = Math.min(Math.max(Math.trunc(options.limit ?? 8), 1), 25);
  const eligible = entries.filter((entry) => matchesFilters(entry, options.filters));
  if (terms.length === 0) {
    return {total: 0, results: []};
  }

  const scored = eligible.map((entry) => {
    const fields = entryFields(entry);
    let total = 0;
    let matchedTerms = 0;
    for (const term of terms) {
      const s = scoreTerm(term, fields);
      if (s > 0) matchedTerms++;
      total += s;
    }
    return {entry, score: total, matchedTerms};
  });

  const allTerms = scored.filter((item) => item.matchedTerms === terms.length && item.score > 0);
  const pool = allTerms.length > 0 ? allTerms : scored.filter((item) => item.score > 0);

  const ranked = pool.sort(
    (a, b) =>
      b.score - a.score ||
      a.entry.title.length - b.entry.title.length ||
      a.entry.title.localeCompare(b.entry.title),
  );
  return {
    total: ranked.length,
    results: ranked
      .slice(0, limit)
      .map(({entry, score}) => ({entry, score: Math.round(score * 100) / 100})),
  };
}

/** Pick the description matching the query language (CJK query -> Chinese description). */
export function pickDescription(entry: IndexEntry, hasCjk: boolean): string | undefined {
  if (hasCjk) return entry.descriptionZh ?? entry.description;
  return entry.description ?? entry.descriptionZh;
}

/** Score curated learning paths against a free-form goal. */
export function searchPaths(paths: LearningPath[], goal: string): LearningPath[] {
  const normalized = goal.toLowerCase();
  if (normalized.trim() === '') return [];
  const scored = paths.map((path) => {
    let score = 0;
    for (const keyword of path.keywords) {
      const kw = keyword.toLowerCase();
      if (normalized.includes(kw)) {
        score += Math.max(kw.length, 2); // longer keywords are stronger signals
      }
    }
    const titles = [path.title, path.titleZh ?? ''].join(' ').toLowerCase();
    if (titles.includes(normalized.trim())) score += 20;
    return {path, score};
  });
  return scored
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((item) => item.path);
}
