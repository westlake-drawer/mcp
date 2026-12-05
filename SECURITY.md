# Security policy

## Scope

This server reads two public JSON files and exposes them as MCP tools. It:

- sends no credentials,
- writes only to its cache directory,
- never executes content from the data files (document text is data, not instructions),
- fetches only from the configured origin (`WD_DATA_ORIGIN`) or local directory.

## Reporting

Report vulnerabilities privately via [GitHub Security Advisories](https://github.com/westlake-drawer/mcp/security/advisories)
once the repository is public, or contact the maintainers through the
[Westlake Drawer community](https://github.com/westlake-drawer/community).

Please include reproduction steps and affected versions. Do not open public
issues for security reports.
