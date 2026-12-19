/**
 * Approved agent tools — READ / SUGGEST only.
 * Guardrail: these never mutate stock, requests, or assignments.
 * Backend controllers + store transactions own all writes.
 */

const { parseRequestMessage } = require('./parse');
const { memoryStore } = require('../services/memoryStore');
const { suggestMatches } = require('../services/matching');
const { scorePriority } = require('../services/priority');

const TOOL_NAMES = Object.freeze([
  'parse_request',
  'check_stock',
  'suggest_match',
  'read_inventory',
  'suggest_priority',
]);

/**
 * parse_request — natural language → structured draft
 */
function parse_request({ message, language } = {}) {
  return parseRequestMessage({ message: message || '', language });
}

/**
 * check_stock — read available/reserved/distributed for an org+type
 */
function check_stock({ organisationId, type } = {}) {
  if (!organisationId) {
    return { error: 'organisationId required', writable: false };
  }
  const resources = memoryStore.listResources({
    organisationId,
    type: type || undefined,
  });
  return {
    organisationId,
    resources: resources.map((r) => ({
      id: r.id,
      type: r.type,
      available: r.available,
      reserved: r.reserved,
      distributed: r.distributed,
      updatedAt: r.updatedAt,
    })),
    writable: false,
  };
}

/**
 * suggest_match — centres by stock + distance (verified only)
 */
function suggest_match({ item, quantity, location, requestId } = {}) {
  let request = null;
  if (requestId) {
    request = memoryStore.getRequest(requestId);
  }
  if (!request) {
    request = {
      id: requestId || 'draft',
      item,
      quantity: Number(quantity) || 0,
      location: location || {},
    };
  }
  if (!request.item || !request.quantity) {
    return { error: 'item and quantity required', writable: false };
  }
  const match = suggestMatches(request);
  return { ...match, writable: false };
}

/**
 * read_inventory — NGO inventory snapshot (read-only)
 */
function read_inventory({ organisationId } = {}) {
  if (!organisationId) {
    return { error: 'organisationId required', writable: false };
  }
  const org = memoryStore.getOrg(organisationId);
  if (!org) return { error: 'ORG_NOT_FOUND', writable: false };
  const inventory = memoryStore.listResources({ organisationId });
  return {
    organisation: {
      id: org.id,
      name: org.name,
      verificationStatus: org.verificationStatus,
      isDemo: org.isDemo,
    },
    inventory,
    writable: false,
  };
}

/**
 * suggest_priority — ranked urgency suggestion with reason (never rejects)
 */
function suggest_priority(requestLike = {}) {
  const scored = scorePriority(requestLike);
  return { ...scored, writable: false };
}

function listTools() {
  return TOOL_NAMES.map((name) => ({
    name,
    writable: false,
    description: {
      parse_request: 'Extract item, quantity, location, urgency from a message',
      check_stock: 'Read stock levels for an organisation',
      suggest_match: 'Suggest verified centres by stock and distance',
      read_inventory: 'Read full NGO inventory snapshot',
      suggest_priority: 'Suggest request priority with transparent reason',
    }[name],
  }));
}

/**
 * Invoke a named tool. Rejects any write-like tool names.
 */
function invokeTool(name, args = {}) {
  if (!TOOL_NAMES.includes(name)) {
    return { error: 'UNKNOWN_OR_FORBIDDEN_TOOL', tool: name, writable: false };
  }
  const fn = {
    parse_request,
    check_stock,
    suggest_match,
    read_inventory,
    suggest_priority,
  }[name];
  return fn(args);
}

module.exports = {
  TOOL_NAMES,
  parse_request,
  check_stock,
  suggest_match,
  read_inventory,
  suggest_priority,
  listTools,
  invokeTool,
};
