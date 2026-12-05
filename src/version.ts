import {createRequire} from 'node:module';

let cached: string | undefined;

/** Injected by the MCPB build (esbuild --define); absent in normal builds. */
declare const __WD_VERSION__: string | undefined;

/** Package version: build-time define -> env -> package.json -> fallback. */
export function getVersion(): string {
  if (cached) return cached;
  if (typeof __WD_VERSION__ === 'string') {
    cached = __WD_VERSION__;
    return cached;
  }
  const fromEnv = process.env['WD_PKG_VERSION'];
  if (fromEnv) {
    cached = fromEnv;
    return cached;
  }
  try {
    const require = createRequire(import.meta.url);
    cached = (require('../package.json') as {version?: string}).version ?? '0.0.0';
  } catch {
    cached = '0.0.0';
  }
  return cached;
}
