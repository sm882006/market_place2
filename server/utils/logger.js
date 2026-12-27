import { randomUUID } from 'node:crypto';

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const CURRENT_LEVEL = LEVELS[process.env.LOG_LEVEL?.toLowerCase()] ?? LEVELS.info;

const write = (level, message, meta) => {
  if (LEVELS[level] < CURRENT_LEVEL) return;
  const entry = {
    time: new Date().toISOString(),
    level,
    msg: message,
    ...(meta && Object.keys(meta).length ? meta : {}),
  };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    process.stderr.write(line + '\n');
  } else {
    process.stdout.write(line + '\n');
  }
};

export const logger = {
  debug: (msg, meta) => write('debug', msg, meta),
  info: (msg, meta) => write('info', msg, meta),
  warn: (msg, meta) => write('warn', msg, meta),
  error: (msg, meta) => write('error', msg, meta),
};

export const requestLogger = (req, res, next) => {
  const reqId = req.headers['x-request-id'] || randomUUID();
  req.id = reqId;
  res.setHeader('X-Request-Id', reqId);
  const start = Date.now();

  res.on('finish', () => {
    const durationMs = Date.now() - start;
    logger.info('http_request', {
      reqId,
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      durationMs,
    });
  });

  next();
};

export const errorHandler = (err, req, res, _next) => {
  const status = err.status || err.statusCode || 500;
  const isProd = process.env.NODE_ENV === 'production';

  logger.error('unhandled_error', {
    reqId: req.id,
    method: req.method,
    path: req.originalUrl,
    status,
    error: err.message,
    ...(isProd ? {} : { stack: err.stack }),
  });

  if (res.headersSent) return;

  return res.status(status).json({
    message: isProd && status >= 500
      ? 'Internal server error.'
      : err.message || 'Internal server error.',
    ...(isProd || !err.stack ? {} : { stack: err.stack }),
  });
};
