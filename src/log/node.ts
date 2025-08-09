import winston from 'winston';

import type { Logger } from './Logger';
import { getCallerName } from './log';
import { logConfig } from './config';

function format(msg: string, quiet?: boolean): string {
  const caller = quiet ? '' : `[${getCallerName()}] `;
  return `${caller}${msg}`;
}

const winstonLogger = winston.createLogger({
  level: 'debug',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.printf(({ timestamp, level, message }) => {
      return `${logConfig.showTimestamp ? timestamp + ' ' : ''}[${level}] ${message}`;
    })
  ),
  transports: [
    new winston.transports.File({ filename: 'out.log' })
  ],
});

export const NodeLogger: Logger = {
  error: (msg, opts) => winstonLogger.error(format(msg, opts?.quiet)),
  warn: (msg, opts) => winstonLogger.warn(format(msg, opts?.quiet)),
  info: (msg, opts) => winstonLogger.info(format(msg, opts?.quiet)),
  debug: (msg, opts) => winstonLogger.debug(format(msg, opts?.quiet)),
};
