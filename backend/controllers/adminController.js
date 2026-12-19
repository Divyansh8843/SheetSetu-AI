const { memoryStore } = require('../services/memoryStore');
const { REQUEST_STATUS } = require('../config/tables');
const { scorePriority } = require('../services/priority');
const { listNotifications } = require('../services/notifications');
const { ok, getQuery } = require('../services/http');

/**
 * GET /admin/overview — simple admin dashboard data.
 */
function adminOverview() {
  const requests = memoryStore.listRequests({});
  const orgs = memoryStore.listOrgs({});
  const resources = memoryStore.listResources({});
  const assignments = memoryStore.listAssignments({});

  const byStatus = {};
  for (const r of requests) {
    byStatus[r.status] = (byStatus[r.status] || 0) + 1;
  }

  const unmet = requests.filter(
    (r) =>
      r.shortage > 0 ||
      r.status === REQUEST_STATUS.SUBMITTED ||
      (r.status === REQUEST_STATUS.MATCHED && r.shortage > 0)
  );

  const duplicates = requests.filter((r) => r.duplicateFlag);
  const pendingOrgs = orgs.filter((o) => o.verificationStatus !== 'verified');

  const stockByOrg = orgs.map((o) => ({
    organisationId: o.id,
    name: o.name,
    isDemo: o.isDemo,
    verificationStatus: o.verificationStatus,
    inventory: resources.filter((r) => r.organisationId === o.id),
  }));

  return ok({
    summary: {
      requests: requests.length,
      byStatus,
      openTasks: assignments.filter((a) => a.status === 'open').length,
      unmetCount: unmet.length,
      duplicateCount: duplicates.length,
      pendingOrgCount: pendingOrgs.length,
    },
    unmetNeeds: unmet.map((r) => ({
      ...r,
      priority: scorePriority(r),
    })),
    duplicates,
    pendingOrganisations: pendingOrgs,
    stockByOrg,
    safetyNotice:
      'Demo data labelled. Not an emergency service — for danger to life call 112.',
  });
}

/**
 * GET /admin/notifications
 */
function adminNotifications(eventOrReq) {
  const q = getQuery(eventOrReq);
  return ok({ notifications: listNotifications(q) });
}

/**
 * GET /admin/priorities — ranked open requests with reasons
 */
function adminPriorities() {
  const open = memoryStore
    .listRequests({})
    .filter((r) =>
      [
        REQUEST_STATUS.SUBMITTED,
        REQUEST_STATUS.MATCHED,
        REQUEST_STATUS.APPROVED,
        REQUEST_STATUS.ASSIGNED,
        REQUEST_STATUS.IN_TRANSIT,
      ].includes(r.status)
    )
    .map((r) => ({ request: r, priority: scorePriority(r) }))
    .sort((a, b) => b.priority.score - a.priority.score);

  return ok({ ranked: open });
}

module.exports = {
  adminOverview,
  adminNotifications,
  adminPriorities,
};
