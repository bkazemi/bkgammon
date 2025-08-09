import log from 'loglevel';

import type { Logger } from './Logger';
import { getCallerName } from './log';
import { logConfig } from './config';

log.setLevel('debug');

function now(): string {
  return new Date().toISOString();
}

function format(msg: string, quiet?: boolean): string {
  const caller = quiet ? '' : `[${getCallerName()}] `;
  return `${caller}${msg}`;
}

function format(msg: string, quiet?: boolean): string {
  const timestamp = logConfig.showTimestamp ? `${now()} ` : '';
  const caller = quiet ? '' : `[${getCallerName()}] `;
  return `${timestamp}${caller}${msg}`;
}

export const BrowserLogger: Logger = {
  info: (msg, opts) => log.info(format(msg, opts?.quiet)),
  debug: (msg, opts) => log.debug(format(msg, opts?.quiet)),
  warn: (msg, opts) => log.warn(format(msg, opts?.quiet)),
  error: (msg, opts) => log.error(format(msg, opts?.quiet)),
};

