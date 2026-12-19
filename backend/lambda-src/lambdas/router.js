/**
 * Shared route table — frontend API_CONTRACT compatible.
 */

const fe = require('../controllers/frontendApi');
const admin = require('../controllers/adminController');
const voice = require('../controllers/voiceController');
const agent = require('../controllers/agentController');
const { memoryStore } = require('../services/memoryStore');
const { clearNotifications } = require('../services/notifications');
const { ok } = require('../services/http');

function normalizePath(rawPath) {
  let path = rawPath || '/';
  path = path.replace(/^\/prod/, '').replace(/^\/\$default/, '');
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);
  return path || '/';
}

function matchRoute(pattern, path) {
  const patternParts = pattern.split('/').filter(Boolean);
  const pathParts = path.split('/').filter(Boolean);
  if (patternParts.length !== pathParts.length) return null;
  const params = {};
  for (let i = 0; i < patternParts.length; i++) {
    if (patternParts[i].startsWith(':')) {
      params[patternParts[i].slice(1)] = pathParts[i];
    } else if (patternParts[i] !== pathParts[i]) {
      return null;
    }
  }
  return params;
}

const ROUTES = [
  {
    method: 'GET',
    pattern: '/health',
    handler: () =>
      ok({
        status: 'ok',
        service: 'sheetsetu-api',
        day: '1-4',
        contract: 'frontend-api',
        features: ['agent', 'reservation', 'claim', 'notifications', 'admin'],
      }),
  },
  {
    method: 'POST',
    pattern: '/demo/reset',
    handler: () => {
      memoryStore.reset();
      clearNotifications();
      return ok({ message: 'Seed data + notifications restored' });
    },
  },

  // Frontend contract endpoints
  { method: 'POST', pattern: '/agent/parse', handler: fe.feParse },
  { method: 'POST', pattern: '/agent/coordinate', handler: agent.coordinateAgent },
  { method: 'GET', pattern: '/agent/tools', handler: agent.getAgentTools },
  { method: 'POST', pattern: '/agent/tools', handler: agent.invokeAgentTool },

  { method: 'POST', pattern: '/requests', handler: fe.feCreateRequest },
  { method: 'GET', pattern: '/requests', handler: fe.feListRequests },
  { method: 'PATCH', pattern: '/requests/:id', handler: fe.fePatchRequest },
  { method: 'POST', pattern: '/requests/:id/approve', handler: fe.feApprove },
  { method: 'POST', pattern: '/requests/:id/decline', handler: fe.feDecline },
  { method: 'POST', pattern: '/requests/:id/cancel', handler: fe.feCancel },

  { method: 'GET', pattern: '/matches/:requestId', handler: fe.feGetMatches },
  { method: 'GET', pattern: '/matches/:id', handler: fe.feGetMatches },

  { method: 'GET', pattern: '/inventory', handler: fe.feGetInventory },
  { method: 'PUT', pattern: '/inventory', handler: fe.fePutInventory },

  { method: 'POST', pattern: '/tasks/:id/claim', handler: fe.feClaim },
  { method: 'POST', pattern: '/tasks/:id/status', handler: fe.feTaskStatus },
  {
    method: 'GET',
    pattern: '/tasks',
    handler: (e) => {
      const { getQuery } = require('../services/http');
      const q = getQuery(e);
      let tasks = memoryStore.listAssignments({});
      if (q.status) tasks = tasks.filter((t) => t.status === q.status);
      return ok({ tasks, count: tasks.length });
    },
  },

  { method: 'GET', pattern: '/admin/overview', handler: admin.adminOverview },
  { method: 'GET', pattern: '/admin/notifications', handler: admin.adminNotifications },
  { method: 'GET', pattern: '/admin/priorities', handler: admin.adminPriorities },

  { method: 'POST', pattern: '/voice/transcribe', handler: voice.transcribe },
  { method: 'POST', pattern: '/voice/speak', handler: voice.speak },
];

async function dispatch(event) {
  const method = (event.httpMethod || event.method || 'GET').toUpperCase();
  const path = normalizePath(event.path || event.rawPath || '/');

  for (const route of ROUTES) {
    if (route.method !== method) continue;
    const params = matchRoute(route.pattern, path);
    if (!params) continue;
    const enriched = {
      ...event,
      pathParameters: { ...(event.pathParameters || {}), ...params },
      queryStringParameters: event.queryStringParameters || event.query || {},
    };
    return await route.handler(enriched);
  }

  return {
    statusCode: 404,
    body: { error: 'NOT_FOUND', message: `No route for ${method} ${path}` },
  };
}

module.exports = { dispatch, ROUTES, normalizePath };
