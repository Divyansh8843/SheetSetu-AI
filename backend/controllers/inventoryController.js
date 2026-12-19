const { memoryStore } = require('../services/memoryStore');
const { ok, fail, parseBody, getQuery } = require('../services/http');

/**
 * GET /inventory?orgId=&type=
 */
function getInventory(eventOrReq) {
  const q = getQuery(eventOrReq);
  if (!q.orgId) {
    return fail(400, 'ORG_REQUIRED', { message: 'orgId query param is required' });
  }

  const org = memoryStore.getOrg(q.orgId);
  if (!org) return fail(404, 'ORG_NOT_FOUND');

  const resources = memoryStore.listResources({
    organisationId: q.orgId,
    type: q.type,
  });

  return ok({
    organisation: {
      id: org.id,
      name: org.name,
      verificationStatus: org.verificationStatus,
      isDemo: org.isDemo,
      location: org.location,
    },
    inventory: resources,
  });
}

/**
 * PUT /inventory — NGO updates available stock (not reserved/distributed directly).
 * Body: { orgId, type, available } or full resource fields.
 */
function putInventory(eventOrReq) {
  const body = parseBody(eventOrReq);
  const { orgId, type, available } = body;

  if (!orgId || !type) {
    return fail(400, 'VALIDATION_ERROR', { message: 'orgId and type are required' });
  }

  const org = memoryStore.getOrg(orgId);
  if (!org) return fail(404, 'ORG_NOT_FOUND');
  if (org.verificationStatus !== 'verified') {
    return fail(403, 'UNVERIFIED_ORGANISATION');
  }

  let resource = memoryStore
    .listResources({ organisationId: orgId, type })[0];

  if (!resource) {
    resource = {
      id: `res-${orgId}-${type}`,
      organisationId: orgId,
      type,
      available: 0,
      reserved: 0,
      distributed: 0,
      updatedAt: new Date().toISOString(),
    };
  }

  if (available != null) {
    const next = Number(available);
    if (!Number.isFinite(next) || next < 0) {
      return fail(400, 'VALIDATION_ERROR', { message: 'available must be >= 0' });
    }
    resource.available = next;
  }

  if (body.reserved != null) resource.reserved = Number(body.reserved);
  if (body.distributed != null) resource.distributed = Number(body.distributed);

  resource.updatedAt = new Date().toISOString();
  memoryStore.putResource(resource);

  return ok({ resource, message: 'Inventory updated' });
}

module.exports = { getInventory, putInventory };
