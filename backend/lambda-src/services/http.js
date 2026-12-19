/**
 * Shared HTTP helpers for Express + Lambda adapters.
 */

function ok(data, statusCode = 200) {
  return { statusCode, body: data };
}

function fail(statusCode, error, extra = {}) {
  return {
    statusCode,
    body: {
      error,
      ...extra,
    },
  };
}

function parseBody(eventOrReq) {
  if (eventOrReq.body == null) return {};
  if (typeof eventOrReq.body === 'string') {
    try {
      return JSON.parse(eventOrReq.body || '{}');
    } catch {
      return {};
    }
  }
  return eventOrReq.body;
}

function getQuery(eventOrReq) {
  return eventOrReq.queryStringParameters || eventOrReq.query || {};
}

function getPathParams(eventOrReq) {
  return eventOrReq.pathParameters || eventOrReq.params || {};
}

module.exports = { ok, fail, parseBody, getQuery, getPathParams };
