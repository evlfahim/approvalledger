import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Resolve the CLI entry point relative to this module (dist/cli-path.js -> packages/cli/dist/cli.js). */
export function resolveCliPath(moduleUrl: string = import.meta.url): string {
  const here = path.dirname(fileURLToPath(moduleUrl));
  return path.resolve(here, '..', '..', 'cli', 'dist', 'cli.js');
}
