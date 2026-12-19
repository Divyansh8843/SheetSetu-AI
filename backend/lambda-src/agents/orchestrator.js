/**
 * SheetSetu orchestrator agent (Day 3).
 * Calls specialised helpers through approved read-only tools.
 * Suggests only — backend rules change stock; humans approve.
 */

const tools = require('./tools');
const { invokeBedrockParse, bedrockEnabled } = require('./bedrock');
const { scorePriority } = require('../services/priority');
const logger = require('../services/logger');

/**
 * Parse a user message via Bedrock (if enabled) else rule tool.
 */
async function parseMessage({ message, language }) {
  const bedrock = await invokeBedrockParse(message, language);
  if (bedrock) {
    // Recompute missing_fields defensively
    const missing = [];
    if (!bedrock.item) missing.push('item');
    if (bedrock.quantity == null || bedrock.quantity <= 0) missing.push('quantity');
    if (!bedrock.location) missing.push('location');
    bedrock.missing_fields = missing;
    bedrock.needs_confirmation = true;
    return bedrock;
  }
  return tools.parse_request({ message, language });
}

/**
 * Full coordination pass for chat UI:
 * 1) understand request
 * 2) if complete → suggest matches + priority
 * Never writes stock.
 */
async function coordinate({ message, language, requestId } = {}) {
  logger.info('agent.coordinate.start', {
    bedrock: bedrockEnabled(),
    hasMessage: Boolean(message),
    requestId: requestId || null,
  });

  let draft = null;
  if (message) {
    draft = await parseMessage({ message, language });
  }

  const result = {
    agent: 'sheetsetu-orchestrator',
    mode: bedrockEnabled() ? 'bedrock+tools' : 'rules+tools',
    guardrail: 'Agent suggests only. Backend rules mutate stock. Humans approve.',
    tools_available: tools.listTools(),
    draft,
    match: null,
    priority: null,
  };

  const ready =
    draft &&
    Array.isArray(draft.missing_fields) &&
    draft.missing_fields.length === 0;

  if (ready || requestId) {
    const matchArgs = requestId
      ? { requestId }
      : {
          item: draft.item,
          quantity: draft.quantity,
          location: draft.location,
        };
    result.match = tools.suggest_match(matchArgs);

    const priorityInput = {
      item: draft?.item,
      quantity: draft?.quantity,
      urgency: draft?.urgency || 'medium',
      peopleAffected: draft?.quantity,
      createdAt: new Date().toISOString(),
    };
    result.priority = tools.suggest_priority(priorityInput);
  } else if (draft) {
    result.priority = scorePriority({
      urgency: draft.urgency,
      quantity: draft.quantity || 0,
      peopleAffected: draft.quantity || 0,
    });
    result.next_action = 'Ask user to confirm/fill missing_fields before saving.';
  }

  logger.info('agent.coordinate.done', {
    missing: draft?.missing_fields || [],
    centres: result.match?.centres?.length || 0,
  });

  return result;
}

/**
 * Explicit tool call endpoint body: { tool, args }
 */
function runTool(tool, args) {
  return tools.invokeTool(tool, args || {});
}

module.exports = {
  parseMessage,
  coordinate,
  runTool,
  listTools: tools.listTools,
};
