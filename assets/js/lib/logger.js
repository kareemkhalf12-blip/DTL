// Tiny non-blocking logger: never throws, never awaits, console only.
const METHODS = { error: 'error', warn: 'warn', info: 'log' };

export function log(level, event, meta) {
  try {
    const method = METHODS[level] ?? 'log';
    console[method](`[DTL] ${event}`, meta ?? '');
  } catch {
    // logging must never break a feature
  }
}
