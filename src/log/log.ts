import type { Logger } from './Logger';

export function getCallerName(depth = 3): string {
  return 'notimpl'

  const stack = new Error().stack?.split('\n');
  if (!stack || stack.length < depth) return 'unknown';

  const line = stack[depth-1]; // caller line
  const match = line.match(/at (\S+)/); // function name
  return match?.[1] ?? 'anonymous';
}

export function printLocalStack(stack?: string): void {
  const rawStack = stack ?? (new Error().stack || '');
  const filtered = rawStack
    .split('\n')
    .filter(line => line.includes(process.cwd()))
    .join('\n');

  log.info(`${filtered}\n`);
}

let resolvedLogger: Logger | null = null;

async function resolveLogger(): Promise<Logger> {
  if (typeof window === 'undefined') {
    const { NodeLogger } = await import('./node');
    resolvedLogger = NodeLogger;
  } else {
    const { BrowserLogger } = await import('./browser');
    resolvedLogger = BrowserLogger;
  }

  return resolvedLogger;
}

function wrap(method: keyof Logger) {
  return async (msg: string, opts?: { quiet?: boolean }) => {
    const logger = await resolveLogger();
    return logger[method](msg, opts);
  };
}

const log = {
  error: wrap('error'),
  warn: wrap('warn'),
  info: wrap('info'),
  debug: wrap('debug'),
}

export default log;
