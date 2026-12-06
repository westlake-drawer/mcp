import type {CatalogSnapshot} from './catalog.js';
import {pickDescription, searchEntries, searchPaths, normalizeQuery} from './search.js';
import type {IndexEntry, LearningPath, SearchIndex} from './schema.js';

export function absoluteUrl(siteOrigin: string, url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  return `${siteOrigin.replace(/\/+$/, '')}${url.startsWith('/') ? url : `/${url}`}`;
}

export function searchResources(
  snapshot: CatalogSnapshot,
  siteOrigin: string,
  args: {query: string; subject?: string; course?: string; kind?: string; limit?: number},
) {
  const {hasCjk, terms} = normalizeQuery(args.query);
  const search = searchEntries(snapshot.index.entries, args.query, {
    limit: args.limit,
    filters: {subject: args.subject, course: args.course, kind: args.kind},
  });
  return {
    query: args.query,
    total: search.total,
    results: search.results.map(({entry, score}) => formatEntry(entry, siteOrigin, hasCjk, score)),
    ...(search.total === 0
      ? {
          hint:
            terms.length === 0
              ? 'The query has no usable search terms. Try keywords like "linear algebra" or "线性代数".'
              : 'No resources matched. Try fewer or more common terms, or call list_majors to browse subjects.',
        }
      : {}),
  };
}

function formatEntry(entry: IndexEntry, siteOrigin: string, hasCjk: boolean, score?: number) {
  const description = pickDescription(entry, hasCjk);
  return {
    title: entry.title,
    url: absoluteUrl(siteOrigin, entry.url),
    subject: entry.subject || undefined,
    course: entry.course || undefined,
    kind: entry.kind,
    repo: entry.repo,
    description,
    ...(score !== undefined ? {score} : {}),
  };
}

export function getLearningPath(snapshot: CatalogSnapshot, siteOrigin: string, goal: string) {
  const matched = searchPaths(snapshot.paths.paths, goal);
  if (matched.length === 0) {
    return {
      found: false,
      hint: 'No curated path matched this goal. Try search_resources with subject keywords instead, and say the index has nothing curated for this goal.',
    };
  }
  return {
    found: true,
    paths: matched.map((path) => formatPath(path, snapshot, siteOrigin)),
  };
}

function formatPath(path: LearningPath, snapshot: CatalogSnapshot, siteOrigin: string) {
  return {
    id: path.id,
    title: path.title,
    titleZh: path.titleZh,
    summary: path.summary,
    steps: path.steps.map((step) => ({
      title: stepTitle(step.url, snapshot.index),
      url: absoluteUrl(siteOrigin, step.url),
      why: step.why,
    })),
  };
}

function stepTitle(url: string, index: SearchIndex): string {
  const withSlash = url.endsWith('/') ? url : `${url}/`;
  const entry = index.entries.find((candidate) => candidate.url === withSlash);
  return entry?.title ?? url;
}

export function getResource(snapshot: CatalogSnapshot, siteOrigin: string, key: string) {
  const needle = key.trim();
  if (needle === '') return {found: false, hint: 'Empty key.'};
  const entries = snapshot.index.entries;
  const withSlash = needle.endsWith('/') ? needle : `${needle}/`;

  // 1. Exact site path.
  const exact = entries.find((entry) => entry.url === withSlash || entry.url === needle);
  if (exact) return {found: true, resource: formatEntry(exact, siteOrigin, false)};

  // 2. Path suffix / prefix match (e.g. "notes/math/calculus" or full https URL).
  const bare = needle.replace(/^https?:\/\/[^/]+/i, '');
  const normalizedBare = bare.endsWith('/') ? bare : `${bare}/`;
  const suffix = entries.find(
    (entry) => entry.url === normalizedBare || entry.url.endsWith(normalizedBare) || normalizedBare.endsWith(entry.url),
  );
  if (suffix) return {found: true, resource: formatEntry(suffix, siteOrigin, false)};

  // 3. Title: exact (case-insensitive), then containment.
  const lowered = needle.toLowerCase();
  const byTitle = entries.find((entry) => entry.title.toLowerCase() === lowered);
  if (byTitle) return {found: true, resource: formatEntry(byTitle, siteOrigin, false)};
  const contains = entries.filter((entry) => entry.title.toLowerCase().includes(lowered));
  if (contains.length === 1) return {found: true, resource: formatEntry(contains[0]!, siteOrigin, false)};
  if (contains.length > 1) {
    return {
      found: false,
      hint: `Several resources match "${needle}". Be specific or use search_resources.`,
      candidates: contains.slice(0, 5).map((entry) => ({title: entry.title, url: absoluteUrl(siteOrigin, entry.url)})),
    };
  }
  return {found: false, hint: 'Not in the index. Use search_resources to browse.'};
}

export function listMajors(snapshot: CatalogSnapshot) {
  const {index} = snapshot;
  const subjects = new Map<string, Map<string, number>>();
  const groups = new Map<string, number>();

  for (const entry of index.entries) {
    const group = entry.group || 'Other';
    groups.set(group, (groups.get(group) ?? 0) + 1);
    const subject = entry.subject || entry.course || group;
    if (!subjects.has(subject)) subjects.set(subject, new Map());
    const courses = subjects.get(subject)!;
    const course = entry.course || 'General';
    courses.set(course, (courses.get(course) ?? 0) + 1);
  }

  const sortedSubjects = [...subjects.entries()]
    .map(([name, courses]) => ({
      name,
      count: [...courses.values()].reduce((sum, count) => sum + count, 0),
      courses: [...courses.entries()]
        .map(([courseName, count]) => ({name: courseName, count}))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  return {
    total: index.entries.length,
    generatedAt: index.generatedAt,
    subjects: sortedSubjects,
    groups: [...groups.entries()]
      .map(([name, count]) => ({name, count}))
      .sort((a, b) => b.count - a.count),
  };
}

export function refreshCache(snapshot: CatalogSnapshot, siteOrigin: string) {
  const indexReport = snapshot.reports.index;
  const pathsReport = snapshot.reports.paths;
  const degraded =
    indexReport.source === 'bundled' ||
    pathsReport.source === 'bundled' ||
    indexReport.stale === true ||
    pathsReport.stale === true ||
    indexReport.error !== undefined ||
    pathsReport.error !== undefined;
  return {
    // The re-fetch itself always ran; `status` says whether it actually
    // improved the data or a file fell back to cache/the bundled snapshot.
    refreshed: true,
    status: degraded ? 'degraded' : 'ok',
    ...(degraded
      ? {
          hint:
            'At least one data file could not be refreshed from the origin; the per-file entries above say which one fell back and why.',
        }
      : {}),
    index: {
      source: indexReport.source,
      error: indexReport.error,
      fetchedAt: indexReport.fetchedAt,
      generatedAt: (snapshot.index as SearchIndex).generatedAt,
      entries: snapshot.index.entries.length,
    },
    paths: {
      source: pathsReport.source,
      error: pathsReport.error,
      fetchedAt: pathsReport.fetchedAt,
      count: snapshot.paths.paths.length,
    },
    site: siteOrigin,
  };
}
