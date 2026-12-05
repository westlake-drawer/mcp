import {createRequire} from 'node:module';

let cached: string | undefined;

/** Package version, read from package.json next to the compiled output. */
export function getVersion(): string {
  if (cached) return cached;
  try {
    const require = createRequire(import.meta.url);
    cached = (require('../package.json') as {version?: string}).version ?? '0.0.0';
  } catch {
    cached = '0.0.0';
  }
  return cached;
}
