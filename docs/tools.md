# Tool reference

All tools return JSON in a single text content block. Scores are relative
weights from the search ranking — higher is better, but only compare them
within one result set.

## `search_resources`

Weighted search over the resource index. Ranking tiers, strongest first:
whole-word match > word-prefix match ("chem" → "chemistry") > inside-word
substring ("mist" → "chemistry"). CJK queries are matched via character
bigram coverage over all fields (computed inside contiguous Chinese runs),
so Chinese queries find English-titled resources and vice versa. Queries
containing CJK get `descriptionZh` in the output.

| Parameter | Type | Notes |
| --- | --- | --- |
| `query` | string (required) | Course, topic, tool name, or keyword; English or Chinese |
| `subject` | string? | Exact, case-insensitive filter, e.g. `"Mathematics"` |
| `course` | string? | e.g. `"Calculus"` |
| `kind` | string? | `"notes"` or `"tool"` |
| `limit` | int 1–25 | Default 8 |

Semantics: every term must match (AND); when nothing matches all terms, the
best any-term (OR) matches are returned instead. The response reports
`total` (the number of matches after ranking, before `limit`) and per-result
`score`. A query with no usable terms (empty, whitespace, or pure symbols)
matches nothing: `total` is 0, `results` is empty, and a `hint` explains what
to try instead.

```json
{
  "query": "量子力学",
  "total": 3,
  "results": [
    {
      "title": "Quantum Mechanics",
      "url": "https://westlake-drawer.github.io/notes/physics/quantum-mechanics/",
      "subject": "Physics",
      "course": "Quantum Mechanics",
      "kind": "notes",
      "repo": "JieteXue/quantum-mechanics-notes",
      "description": "量子力学个人笔记：公设、角动量、近似方法、路径积分与散射。",
      "score": 2
    }
  ]
}
```

## `get_learning_path`

| Parameter | Type | Notes |
| --- | --- | --- |
| `goal` | string (required) | Free text, English or Chinese |

Matches curated paths by their keyword lists (English + Chinese) plus titles.
Returns up to 3 paths; step titles are resolved from the index. When nothing
matches it says so honestly (`found: false` + hint) instead of inventing a plan.

## `get_resource`

| Parameter | Type | Notes |
| --- | --- | --- |
| `key` | string (required) | Site path (`/notes/math/calculus/`, trailing slash optional) or resource title |

Lookup order: exact path → path suffix/prefix → exact title → unique title
substring. Ambiguous title matches return candidates instead of guessing.

## `list_majors`

No parameters. Returns subjects with per-course counts, plus the top-level
groups (`Course Notes`, `Tools`), and the index `generatedAt` timestamp.

## `refresh_cache`

No parameters. Forces revalidation of both data files right now and reports,
per file: source (`remote` / `cache` / `bundled` / `dir`), `fetchedAt`, and the
last error if a fallback was used. The top-level `status` is `ok` when every
file came from a confirmed read, and `degraded` (plus a `hint`) when any file
fell back to a stale cache or the bundled snapshot — so an agent never mistakes
old data for a successful refresh. Useful after the site publishes new data.

## Resources

- `westlake-drawer://catalog` — the full search index JSON
- `westlake-drawer://paths` — the curated paths JSON

## Prompts

- `find_resources(topic)` — search-and-present working mode
- `plan_learning(goal)` — turn a goal into an ordered plan from curated paths

Both prompts instruct the agent to stay inside the index and not explain the
material — consistent with the server's "answers where to look" scope.
