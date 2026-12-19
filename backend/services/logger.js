/**
 * Structured logs (CloudWatch-friendly JSON lines).
 */

function log(level, message, meta = {}) {
  const entry = {
    ts: new Date().toISOString(),
    level,
    service: 'sheetsetu-api',
    message,
    ...meta,
  };
  const line = JSON.stringify(entry);
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
  return entry;
}

module.exports = {
  info: (msg, meta) => log('info', msg, meta),
  warn: (msg, meta) => log('warn', msg, meta),
  error: (msg, meta) => log('error', msg, meta),
};
