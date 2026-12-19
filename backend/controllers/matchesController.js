const { memoryStore } = require('../services/memoryStore');
const { suggestMatches } = require('../services/matching');
const { scorePriority } = require('../services/priority');
const { ok, fail, getPathParams } = require('../services/http');

/**
 * GET /matches/{requestId}
 */
function getMatches(eventOrReq) {
  const { requestId } = getPathParams(eventOrReq);
  const request = memoryStore.getRequest(requestId);
  if (!request) return fail(404, 'REQUEST_NOT_FOUND');

  const match = suggestMatches(request);
  const priority = scorePriority(request);
  return ok({
    requestId,
    centres: match.centres,
    shortage: match.shortage,
    bestMatch: match.bestMatch,
    noVerifiedStock: match.noVerifiedStock,
    priority,
  });
}

module.exports = { getMatches };
