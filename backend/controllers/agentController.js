const { parseMessage, coordinate, runTool, listTools } = require('../agents/orchestrator');
const { ok, fail, parseBody } = require('../services/http');
const logger = require('../services/logger');

/**
 * POST /agent/parse
 * Bedrock (optional) → rule tools. Always confirm before save.
 */
async function parseAgent(eventOrReq) {
  const body = parseBody(eventOrReq);
  if (!body.message || typeof body.message !== 'string') {
    return fail(400, 'MESSAGE_REQUIRED', { message: 'message is required' });
  }
  const draft = await parseMessage({
    message: body.message,
    language: body.language,
  });
  logger.info('agent.parse', {
    parser: draft.parser,
    missing: draft.missing_fields,
  });
  return ok(draft);
}

/**
 * POST /agent/coordinate
 * Orchestrator: parse + suggest match + priority (read-only tools).
 */
async function coordinateAgent(eventOrReq) {
  const body = parseBody(eventOrReq);
  if (!body.message && !body.requestId) {
    return fail(400, 'INPUT_REQUIRED', {
      message: 'message or requestId is required',
    });
  }
  const result = await coordinate(body);
  return ok(result);
}

/**
 * POST /agent/tools
 * Explicit tool invoke for demos / debugging. Write tools are rejected.
 */
function invokeAgentTool(eventOrReq) {
  const body = parseBody(eventOrReq);
  if (!body.tool) return fail(400, 'TOOL_REQUIRED');
  const result = runTool(body.tool, body.args || {});
  if (result.error === 'UNKNOWN_OR_FORBIDDEN_TOOL') {
    return fail(403, result.error, result);
  }
  return ok({ tool: body.tool, result });
}

/**
 * GET /agent/tools
 */
function getAgentTools() {
  return ok({
    tools: listTools(),
    guardrail: 'Agent tools are read/suggest only. Stock writes happen in backend rules.',
  });
}

module.exports = {
  parseAgent,
  coordinateAgent,
  invokeAgentTool,
  getAgentTools,
};
