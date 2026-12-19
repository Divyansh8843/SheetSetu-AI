const { v4: uuidv4 } = require('uuid');
const { memoryStore } = require('../services/memoryStore');
const { suggestMatches } = require('../services/matching');
const { scorePriority } = require('../services/priority');
const {
  notifyRequestApproved,
  notifyTaskOpen,
} = require('../services/notifications');
const { REQUEST_STATUS, TASK_STATUS } = require('../config/tables');
const { ok, fail, parseBody, getQuery, getPathParams } = require('../services/http');

function looksDuplicate(candidate) {
  const recent = memoryStore.listRequests({ requesterId: candidate.requesterId });
  const windowMs = 24 * 60 * 60 * 1000;
  const now = Date.now();
  return recent.some((r) => {
    if (r.id === candidate.id) return false;
    if (r.item !== candidate.item) return false;
    if (r.quantity !== candidate.quantity) return false;
    const sameLabel =
      (r.location?.label || '').toLowerCase() ===
      (candidate.location?.label || '').toLowerCase();
    if (!sameLabel) return false;
    const created = new Date(r.createdAt).getTime();
    return now - created < windowMs;
  });
}

/**
 * POST /requests — save confirmed request, auto-match if possible.
 */
function createRequest(eventOrReq) {
  const body = parseBody(eventOrReq);
  const { item, quantity, location, urgency, requesterId, language, peopleAffected } = body;

  if (!item || !quantity || !location) {
    return fail(400, 'VALIDATION_ERROR', {
      message: 'item, quantity, and location are required',
      missing: [
        !item && 'item',
        !quantity && 'quantity',
        !location && 'location',
      ].filter(Boolean),
    });
  }

  const request = {
    id: uuidv4(),
    requesterId: requesterId || 'user-requester-1',
    item,
    quantity: Number(quantity),
    location,
    urgency: urgency || 'medium',
    status: REQUEST_STATUS.SUBMITTED,
    peopleAffected: peopleAffected || Number(quantity),
    language: language || 'en',
    createdAt: new Date().toISOString(),
    duplicateFlag: false,
    matchedOrgId: null,
    approvedOrgId: null,
    reservedQuantity: 0,
    shortage: 0,
  };

  request.duplicateFlag = looksDuplicate(request);

  // Auto-match verified centres
  const match = suggestMatches(request);
  if (match.bestMatch) {
    request.status = REQUEST_STATUS.MATCHED;
    request.matchedOrgId = match.bestMatch.organisationId;
    request.shortage = match.shortage;
    request.matchReason = match.bestMatch.reason;
  } else {
    request.shortage = request.quantity;
    request.matchReason = 'No verified centre with stock';
  }

  const priority = scorePriority(request);
  request.priority = priority;

  memoryStore.putRequest(request);

  return ok(
    {
      request,
      priority,
      match: {
        centres: match.centres,
        shortage: match.shortage,
        bestMatch: match.bestMatch,
      },
    },
    201
  );
}

/**
 * GET /requests?status=&requesterId=&orgId=
 */
function listRequests(eventOrReq) {
  const q = getQuery(eventOrReq);
  const filter = {};
  if (q.status) filter.status = q.status;
  if (q.requesterId) filter.requesterId = q.requesterId;
  if (q.orgId) filter.orgId = q.orgId;

  let requests = memoryStore.listRequests(filter);

  // Role-friendly: if orgId given without status, include matched+approved for that org
  if (q.orgId && !q.status) {
    requests = memoryStore.listRequests({}).filter(
      (r) => r.matchedOrgId === q.orgId || r.approvedOrgId === q.orgId
    );
  }

  return ok({ requests, count: requests.length });
}

/**
 * GET /requests/{id}
 */
function getRequest(eventOrReq) {
  const { id } = getPathParams(eventOrReq);
  const request = memoryStore.getRequest(id);
  if (!request) return fail(404, 'REQUEST_NOT_FOUND');
  return ok({ request });
}

/**
 * POST /requests/{id}/approve — NGO approves, stock reserved, task opened.
 */
async function approveRequest(eventOrReq) {
  const { id } = getPathParams(eventOrReq);
  const body = parseBody(eventOrReq);
  const request = memoryStore.getRequest(id);

  if (!request) return fail(404, 'REQUEST_NOT_FOUND');
  if (
    request.status !== REQUEST_STATUS.MATCHED &&
    request.status !== REQUEST_STATUS.SUBMITTED
  ) {
    return fail(409, 'INVALID_STATUS', {
      message: `Cannot approve from status ${request.status}`,
      status: request.status,
    });
  }

  const orgId = body.orgId || request.matchedOrgId;
  if (!orgId) return fail(400, 'ORG_REQUIRED', { message: 'orgId is required' });

  const org = memoryStore.getOrg(orgId);
  if (!org || org.verificationStatus !== 'verified') {
    return fail(403, 'UNVERIFIED_ORGANISATION', {
      message: 'Unverified organisation cannot approve as provider',
    });
  }

  const resources = memoryStore.listResources({ organisationId: orgId, type: request.item });
  const resource = resources[0];
  if (!resource) return fail(404, 'RESOURCE_NOT_FOUND');

  // Partial approve allowed: reserve min(requested, available) or body.quantity
  const requestedQty = body.quantity != null ? Number(body.quantity) : request.quantity;
  const reserveQty = Math.min(requestedQty, resource.available);

  if (reserveQty <= 0) {
    return fail(409, 'INSUFFICIENT_STOCK', {
      available: resource.available,
      needed: requestedQty,
    });
  }

  const reservation = memoryStore.reserveStock({
    organisationId: orgId,
    type: request.item,
    quantity: reserveQty,
  });

  if (!reservation.ok) {
    return fail(409, reservation.error, { available: reservation.available });
  }

  const shortage = Math.max(0, request.quantity - reserveQty);

  request.status = REQUEST_STATUS.APPROVED;
  request.approvedOrgId = orgId;
  request.matchedOrgId = orgId;
  request.reservedQuantity = reserveQty;
  request.shortage = shortage;
  request.approvedAt = new Date().toISOString();
  memoryStore.putRequest(request);

  // Open volunteer task
  const assignment = {
    id: uuidv4(),
    requestId: request.id,
    volunteerId: null,
    organisationId: orgId,
    pickup: org.location,
    dropOff: request.location,
    item: request.item,
    quantity: reserveQty,
    status: TASK_STATUS.OPEN,
    createdAt: new Date().toISOString(),
  };
  memoryStore.putAssignment(assignment);

  const notifications = await Promise.all([
    notifyRequestApproved(request, assignment),
    notifyTaskOpen(assignment),
  ]);

  return ok({
    request,
    resource: reservation.resource,
    assignment,
    shortage,
    priority: scorePriority(request),
    notifications,
    message:
      shortage > 0
        ? `Partial approval: reserved ${reserveQty}, shortage ${shortage}`
        : `Reserved ${reserveQty} ${request.item}(s)`,
  });
}

/**
 * POST /requests/{id}/decline — back to matching, no stock change if not reserved.
 */
function declineRequest(eventOrReq) {
  const { id } = getPathParams(eventOrReq);
  const body = parseBody(eventOrReq);
  const request = memoryStore.getRequest(id);
  if (!request) return fail(404, 'REQUEST_NOT_FOUND');

  if (request.status === REQUEST_STATUS.APPROVED && request.reservedQuantity > 0) {
    memoryStore.releaseStock({
      organisationId: request.approvedOrgId,
      type: request.item,
      quantity: request.reservedQuantity,
    });
    request.reservedQuantity = 0;

    const assignment = memoryStore.getAssignmentByRequest(request.id);
    if (assignment && assignment.status === TASK_STATUS.OPEN) {
      assignment.status = TASK_STATUS.CANCELLED;
      memoryStore.putAssignment(assignment);
    }
  }

  request.status = REQUEST_STATUS.MATCHED;
  request.declineReason = body.reason || 'declined';
  request.approvedOrgId = null;
  request.matchedOrgId = null;
  request.declinedAt = new Date().toISOString();

  // Re-run matching excluding previous decline is future work; re-suggest now
  const match = suggestMatches(request);
  if (match.bestMatch) {
    request.matchedOrgId = match.bestMatch.organisationId;
    request.shortage = match.shortage;
    request.matchReason = match.bestMatch.reason;
  }

  memoryStore.putRequest(request);
  return ok({ request, match, message: 'Request returned to matching' });
}

/**
 * PATCH /requests/{id} — mid-route quantity change adjusts reservation.
 */
function patchRequest(eventOrReq) {
  const { id } = getPathParams(eventOrReq);
  const body = parseBody(eventOrReq);
  const request = memoryStore.getRequest(id);
  if (!request) return fail(404, 'REQUEST_NOT_FOUND');

  if (body.newQuantity == null) {
    return fail(400, 'VALIDATION_ERROR', { message: 'newQuantity is required' });
  }

  const newQuantity = Number(body.newQuantity);
  if (!Number.isFinite(newQuantity) || newQuantity <= 0) {
    return fail(400, 'VALIDATION_ERROR', { message: 'newQuantity must be a positive number' });
  }

  const oldQuantity = request.reservedQuantity || request.quantity;

  if (
    request.approvedOrgId &&
    request.reservedQuantity > 0 &&
    [REQUEST_STATUS.APPROVED, REQUEST_STATUS.ASSIGNED, REQUEST_STATUS.IN_TRANSIT].includes(
      request.status
    )
  ) {
    const adjusted = memoryStore.adjustReservation({
      organisationId: request.approvedOrgId,
      type: request.item,
      oldQuantity: request.reservedQuantity,
      newQuantity,
    });
    if (!adjusted.ok) {
      return fail(409, adjusted.error, { available: adjusted.available });
    }

    request.reservedQuantity = newQuantity;
    request.quantity = newQuantity;
    request.shortage = Math.max(0, (body.originalNeeded || newQuantity) - newQuantity);

    const assignment = memoryStore.getAssignmentByRequest(request.id);
    if (assignment) {
      assignment.quantity = newQuantity;
      memoryStore.putAssignment(assignment);
    }

    memoryStore.putRequest(request);
    return ok({
      request,
      resource: adjusted.resource,
      message: `Reservation adjusted from ${oldQuantity} to ${newQuantity}`,
    });
  }

  // Not yet reserved — just update requested quantity and re-match
  request.quantity = newQuantity;
  const match = suggestMatches(request);
  if (match.bestMatch) {
    request.status = REQUEST_STATUS.MATCHED;
    request.matchedOrgId = match.bestMatch.organisationId;
    request.shortage = match.shortage;
  }
  memoryStore.putRequest(request);
  return ok({ request, match });
}

/**
 * POST /requests/{id}/cancel — release reserved stock.
 */
function cancelRequest(eventOrReq) {
  const { id } = getPathParams(eventOrReq);
  const request = memoryStore.getRequest(id);
  if (!request) return fail(404, 'REQUEST_NOT_FOUND');

  if (request.reservedQuantity > 0 && request.approvedOrgId) {
    memoryStore.releaseStock({
      organisationId: request.approvedOrgId,
      type: request.item,
      quantity: request.reservedQuantity,
    });
    request.reservedQuantity = 0;
  }

  const assignment = memoryStore.getAssignmentByRequest(request.id);
  if (assignment && ![TASK_STATUS.COMPLETED, TASK_STATUS.CANCELLED].includes(assignment.status)) {
    assignment.status = TASK_STATUS.CANCELLED;
    memoryStore.putAssignment(assignment);
  }

  request.status = REQUEST_STATUS.CANCELLED;
  request.cancelledAt = new Date().toISOString();
  memoryStore.putRequest(request);

  return ok({ request, message: 'Request cancelled; reserved stock released' });
}

module.exports = {
  createRequest,
  listRequests,
  getRequest,
  approveRequest,
  declineRequest,
  patchRequest,
  cancelRequest,
};
