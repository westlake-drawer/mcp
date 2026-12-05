/**
 * Data contract for the two Westlake Drawer data files.
 *
 * The server consumes:
 *   {origin}/search-index.json  -> SearchIndex
 *   {origin}/paths.json         -> PathsFile
 *
 * Both files are validated after every load (remote, cache, or bundled),
 * so a malformed payload can never reach the tools.
 */

export interface IndexEntry {
  /** GitHub repository, e.g. "qwerasdasd1/Calculus-notes". */
  repo?: string;
  title: string;
  description?: string;
  descriptionZh?: string;
  /** Site path, e.g. "/notes/math/calculus/". */
  url: string;
  /** "notes" | "tool" | ... */
  kind?: string;
  /** "Course Notes" | "Tools" | ... */
  group?: string;
  /** e.g. "Mathematics"; tools may leave this empty. */
  subject?: string;
  /** e.g. "Calculus", or "AI Tools" / "Apps" for tools. */
  course?: string;
  /** Repository-relative markdown path of the index page. */
  path?: string;
}

export interface SearchIndex {
  generatedAt?: string;
  entries: IndexEntry[];
}

export interface PathStep {
  url: string;
  why?: string;
}

export interface LearningPath {
  id: string;
  title: string;
  titleZh?: string;
  keywords: string[];
  summary?: string;
  steps: PathStep[];
}

export interface PathsFile {
  paths: LearningPath[];
}

export type SlotName = 'index' | 'paths';

export class DataFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DataFormatError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function optionalString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

export function parseIndexEntry(value: unknown): IndexEntry {
  if (!isRecord(value) || typeof value['url'] !== 'string' || typeof value['title'] !== 'string') {
    throw new DataFormatError('entry must have string "title" and "url"');
  }
  return {
    repo: optionalString(value['repo']),
    title: value['title'],
    description: optionalString(value['description']),
    descriptionZh: optionalString(value['descriptionZh']),
    url: value['url'],
    kind: optionalString(value['kind']),
    group: optionalString(value['group']),
    subject: optionalString(value['subject']),
    course: optionalString(value['course']),
    path: optionalString(value['path']),
  };
}

export function validateSearchIndex(value: unknown): SearchIndex {
  if (!isRecord(value) || !Array.isArray(value['entries'])) {
    throw new DataFormatError('search index must be an object with an "entries" array');
  }
  const entries = value['entries'].map(parseIndexEntry);
  if (entries.length === 0) {
    throw new DataFormatError('search index has no entries');
  }
  const generatedAt = optionalString(value['generatedAt']);
  return generatedAt ? {generatedAt, entries} : {entries};
}

export function validatePaths(value: unknown): PathsFile {
  if (!isRecord(value) || !Array.isArray(value['paths'])) {
    throw new DataFormatError('paths file must be an object with a "paths" array');
  }
  const paths = value['paths']
    .filter(isRecord)
    .filter((raw) => typeof raw['id'] === 'string' && typeof raw['title'] === 'string')
    .map((raw): LearningPath => {
      const steps = Array.isArray(raw['steps'])
        ? raw['steps']
            .filter(isRecord)
            .filter((step) => typeof step['url'] === 'string')
            .map((step): PathStep => ({url: step['url'] as string, why: optionalString(step['why'])}))
        : [];
      return {
        id: raw['id'] as string,
        title: raw['title'] as string,
        titleZh: optionalString(raw['titleZh']),
        keywords: asStringArray(raw['keywords']),
        summary: optionalString(raw['summary']),
        steps,
      };
    });
  return {paths};
}
