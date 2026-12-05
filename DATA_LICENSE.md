# Data license

The bundled snapshot in `data/` (`search-index.json`, `paths.json`) is public
site metadata from [Westlake Drawer](https://westlake-drawer.github.io/) —
titles, descriptions, URLs, and repository names of openly shared student
notes and tools, plus curated learning-path orderings.

- The snapshot is included **only** as an offline fallback so the server works
  before the first successful fetch and when the origin is unreachable.
- The data belongs to the Westlake Drawer project and its contributors; its
  use is governed by the site's [Terms of Use](https://westlake-drawer.github.io/legal/terms/).
- The underlying notes and tools are owned by their respective authors; this
  package never distributes their content, only the index metadata that points
  to them.

When serving data from your own origin (`WD_DATA_ORIGIN` / `WD_DATA_DIR`),
make sure you have the right to redistribute it.
