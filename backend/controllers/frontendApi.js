/**
 * Frontend API_CONTRACT-compatible handlers (Member A shapes).
 * Uses memory store; hydrate/persist to DynamoDB when configured.
 */

const { v4: uuidv4 } = require('uuid');
const { memoryStore } = require('../services/memoryStore');
const { suggestMatches } = require('../services/matching');
const { parseRequestMessage } = require('../agents/parse');
const { REQUEST_STATUS, TASK_STATUS } = require('../config/tables');
const {
  toInternalItem,
  toFeItem,
  toInternalStatus,
  toFeStatus,
  toInternalUrgency,
  toFeUrgency,
  appendTimeline,
  toFeRequest,
  toFeOrg,
  locationLabel,
} = require('../services/feMap');
const { ok, fail, parseBody, getQuery, getPathParams } = require('../services/http');
const {
  notifyRequestApproved,
  notifyTaskOpen,
  notifyDeliveryCompleted,
} = require('../services/notifications');

function buildFeOrgs() {
  return memoryStore
    .listOrgs({})
    .filter((o) => o.verificationStatus === 'verified')
    .map((o) =>
      toFeOrg(o, memoryStore.listResources({ organisationId: o.id }))
    );
}

function enrichRequest(request) {
  const orgId = request.matchedOrgId || request.approvedOrgId;
  const org = orgId ? memoryStore.getOrg(orgId) : null;
  return toFeRequest(request, org);
}

/**
 * POST /agent/parse — body: { text | message, previous? }
 */
function feParse(event) {
  const body = parseBody(event);
  const text = body.text || body.message;
  if (!text || typeof text !== 'string') {
    return fail(400, 'MESSAGE_REQUIRED', { message: 'text is required' });
  }

  const draft = parseRequestMessage({ message: text, language: body.language });
  const previous = body.previous || {};

  const item = toFeItem(draft.item) || previous.item;
  const quantity = draft.quantity ?? previous.quantity;
  const location =
    (draft.location && locationLabel(draft.location)) || previous.location;
  const urgency = draft.urgency
    ? toFeUrgency(draft.urgency)
    : previous.urgency;

  const missing = [];
  if (!item) missing.push('item');
  if (quantity == null || quantity <= 0) missing.push('quantity');
  if (!location) missing.push('location');

  return ok({
    item: item || undefined,
    quantity: quantity ?? undefined,
    location: location || undefined,
    urgency: urgency || undefined,
    missing_fields: missing,
    needs_confirmation: true,
    parser: draft.parser,
  });
}

/**
 * POST /requests — CreateRequestInput → ReliefRequest
 */
function feCreateRequest(event) {
  const body = parseBody(event);
  const item = toInternalItem(body.item);
  const quantity = Number(body.quantity);
  const locationRaw = body.location;
  const urgency = toInternalUrgency(body.urgency);

  if (!item || !quantity || !locationRaw) {
    return fail(400, 'VALIDATION_ERROR', {
      message: 'item, quantity, and location are required',
    });
  }

  const location =
    typeof locationRaw === 'string'
      ? { label: locationRaw, city: 'Gwalior', lat: 26.2183, lng: 78.1828 }
      : locationRaw;

  const request = {
    id: `REQ-${Date.now().toString().slice(-6)}`,
    requesterId: body.requesterId || 'user-requester-1',
    requesterName: body.requesterName || 'Shelter Coordinator',
    rawInput: body.rawInput,
    item,
    quantity,
    location,
    urgency,
    status: REQUEST_STATUS.SUBMITTED,
    peopleAffected: quantity,
    language: body.language || 'en',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    duplicateFlag: false,
    matchedOrgId: null,
    approvedOrgId: null,
    reservedQuantity: 0,
    shortage: 0,
    declinedNgoIds: [],
    timeline: [
      {
        status: 'SUBMITTED',
        timestamp: new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        note: 'Request logged via SheetSetu chat',
      },
    ],
  };

  const match = suggestMatches(request);
  if (match.bestMatch) {
    request.status = REQUEST_STATUS.MATCHED;
    request.matchedOrgId = match.bestMatch.organisationId;
    request.suggestedNgoId = match.bestMatch.organisationId;
    request.shortage = match.shortage;
    request.matchReason = match.bestMatch.reason;
    request.aiReason = match.bestMatch.reason;
    request.distanceKm = match.bestMatch.distanceKm || 0;
    request.timeline = appendTimeline(
      request,
      REQUEST_STATUS.MATCHED,
      `Suggested ${match.bestMatch.name}`
    );
  }

  memoryStore.putRequest(request);
  return ok(enrichRequest(request), 201);
}

/**
 * GET /requests?status=&ngoId=
 */
function feListRequests(event) {
  const q = getQuery(event);
  let requests = memoryStore.listRequests({});

  if (q.status) {
    const st = toInternalStatus(q.status);
    requests = requests.filter((r) => r.status === st);
  }
  if (q.ngoId) {
    requests = requests.filter(
      (r) => r.matchedOrgId === q.ngoId || r.approvedOrgId === q.ngoId
    );
  }
  if (q.orgId) {
    requests = requests.filter(
      (r) => r.matchedOrgId === q.orgId || r.approvedOrgId === q.orgId
    );
  }

  return ok(requests.map(enrichRequest));
}

/**
 * GET /matches/:requestId
 */
function feGetMatches(event) {
  const { requestId, id } = getPathParams(event);
  const rid = requestId || id;
  const request = memoryStore.getRequest(rid);
  if (!request) return fail(404, 'REQUEST_NOT_FOUND', { message: 'Request not found' });

  const match = suggestMatches(request);
  const best = match.bestMatch;
  const orgs = buildFeOrgs();
  const suggestedNgo = best
    ? orgs.find((o) => o.id === best.organisationId) || null
    : null;

  return ok({
    requestId: rid,
    suggestedNgo,
    reason: best?.reason || 'No verified centre with stock',
    hasShortage: (match.shortage || 0) > 0,
    available: best?.available || 0,
    excludedNgoIds: request.declinedNgoIds || [],
  });
}

/**
 * POST /requests/:id/approve
 */
async function feApprove(event) {
  const { id } = getPathParams(event);
  const body = parseBody(event);
  const request = memoryStore.getRequest(id);
  if (!request) return fail(404, 'REQUEST_NOT_FOUND', { message: 'Request not found' });

  if (
    ![REQUEST_STATUS.MATCHED, REQUEST_STATUS.SUBMITTED].includes(request.status)
  ) {
    return fail(409, 'INVALID_STATUS', {
      message: `Cannot approve from ${request.status}`,
    });
  }

  const orgId = body.orgId || request.matchedOrgId || request.suggestedNgoId;
  if (!orgId) return fail(400, 'ORG_REQUIRED', { message: 'No NGO to approve' });

  const org = memoryStore.getOrg(orgId);
  if (!org || org.verificationStatus !== 'verified') {
    return fail(403, 'UNVERIFIED_ORGANISATION', { message: 'Unverified organisation' });
  }

  const resources = memoryStore.listResources({
    organisationId: orgId,
    type: request.item,
  });
  const resource = resources[0];
  if (!resource || resource.available <= 0) {
    return fail(409, 'INSUFFICIENT_STOCK', { message: 'Already claimed' });
  }

  const reserveQty = Math.min(request.quantity, resource.available);
  const reservation = memoryStore.reserveStock({
    organisationId: orgId,
    type: request.item,
    quantity: reserveQty,
  });
  if (!reservation.ok) {
    return fail(409, reservation.error, { message: 'Already claimed' });
  }

  request.status = REQUEST_STATUS.APPROVED;
  request.approvedOrgId = orgId;
  request.matchedOrgId = orgId;
  request.suggestedNgoId = orgId;
  request.reservedQuantity = reserveQty;
  request.shortage = Math.max(0, request.quantity - reserveQty);
  request.updatedAt = new Date().toISOString();
  request.timeline = appendTimeline(
    request,
    REQUEST_STATUS.APPROVED,
    `Reserved ${reserveQty} ${toFeItem(request.item)} at ${org.name}`
  );
  memoryStore.putRequest(request);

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

  await Promise.all([
    notifyRequestApproved(request, assignment),
    notifyTaskOpen(assignment),
  ]);

  return ok(enrichRequest(request));
}

/**
 * POST /requests/:id/decline
 */
function feDecline(event) {
  const { id } = getPathParams(event);
  const body = parseBody(event);
  const request = memoryStore.getRequest(id);
  if (!request) return fail(404, 'REQUEST_NOT_FOUND', { message: 'Request not found' });

  const declinedId = request.matchedOrgId || request.suggestedNgoId;
  request.declinedNgoIds = [
    ...(request.declinedNgoIds || []),
    ...(declinedId ? [declinedId] : []),
  ];
  request.declineReason = body.reason || 'declined';

  if (request.reservedQuantity > 0 && request.approvedOrgId) {
    memoryStore.releaseStock({
      organisationId: request.approvedOrgId,
      type: request.item,
      quantity: request.reservedQuantity,
    });
    request.reservedQuantity = 0;
  }

  const assignment = memoryStore.getAssignmentByRequest(request.id);
  if (assignment && assignment.status === TASK_STATUS.OPEN) {
    assignment.status = TASK_STATUS.CANCELLED;
    memoryStore.putAssignment(assignment);
  }

  request.status = REQUEST_STATUS.MATCHED;
  request.approvedOrgId = null;
  request.matchedOrgId = null;
  request.updatedAt = new Date().toISOString();

  const match = suggestMatches(request);
  // Prefer centres not already declined
  const next = (match.centres || []).find(
    (c) => !(request.declinedNgoIds || []).includes(c.organisationId)
  );
  if (next) {
    request.matchedOrgId = next.organisationId;
    request.suggestedNgoId = next.organisationId;
    request.matchReason = next.reason;
    request.aiReason = next.reason;
    request.distanceKm = next.distanceKm || 0;
    request.shortage = next.shortage;
  }

  request.timeline = appendTimeline(
    request,
    REQUEST_STATUS.MATCHED,
    body.reason || 'NGO declined; returned to matching'
  );
  memoryStore.putRequest(request);
  return ok(enrichRequest(request));
}

/**
 * POST /tasks/:id/claim — id is requestId (FE contract)
 */
function feClaim(event) {
  const { id } = getPathParams(event);
  const body = parseBody(event);
  const volunteerName = body.volunteerName || body.volunteerId || 'Volunteer';

  const assignment =
    memoryStore.getAssignmentByRequest(id) || memoryStore.getAssignment(id);
  if (!assignment) {
    return fail(404, 'TASK_NOT_FOUND', { message: 'Task not found' });
  }

  const result = memoryStore.claimAssignment(assignment.id, volunteerName);
  if (!result.ok) {
    return fail(result.statusCode || 409, result.error, {
      message: 'Already claimed',
    });
  }

  const request = memoryStore.getRequest(assignment.requestId);
  if (request) {
    request.status = REQUEST_STATUS.ASSIGNED;
    request.assignedVolunteerId = volunteerName;
    request.volunteerName = volunteerName;
    request.updatedAt = new Date().toISOString();
    request.timeline = appendTimeline(
      request,
      REQUEST_STATUS.ASSIGNED,
      `Claimed by ${volunteerName}`
    );
    memoryStore.putRequest(request);
  }

  return ok(enrichRequest(request));
}

/**
 * POST /tasks/:id/status — id is requestId; status IN_TRANSIT | COMPLETED | cancelled
 */
async function feTaskStatus(event) {
  const { id } = getPathParams(event);
  const body = parseBody(event);
  const feStatus = body.status;
  const status = toInternalStatus(feStatus);

  const assignment =
    memoryStore.getAssignmentByRequest(id) || memoryStore.getAssignment(id);
  if (!assignment) return fail(404, 'TASK_NOT_FOUND', { message: 'Task not found' });

  const request = memoryStore.getRequest(assignment.requestId);

  if (status === TASK_STATUS.IN_TRANSIT || status === 'in_transit') {
    assignment.status = TASK_STATUS.IN_TRANSIT;
    assignment.inTransitAt = new Date().toISOString();
    memoryStore.putAssignment(assignment);
    if (request) {
      request.status = REQUEST_STATUS.IN_TRANSIT;
      request.updatedAt = new Date().toISOString();
      request.timeline = appendTimeline(
        request,
        REQUEST_STATUS.IN_TRANSIT,
        body.note || 'Picked up and en route'
      );
      memoryStore.putRequest(request);
    }
    return ok(enrichRequest(request));
  }

  if (status === TASK_STATUS.COMPLETED || status === 'completed') {
    const distributed = memoryStore.distributeStock({
      organisationId: assignment.organisationId,
      type: assignment.item,
      quantity: assignment.quantity,
    });
    if (!distributed.ok) return fail(409, distributed.error);

    assignment.status = TASK_STATUS.COMPLETED;
    assignment.completedAt = new Date().toISOString();
    memoryStore.putAssignment(assignment);

    if (request) {
      request.status = REQUEST_STATUS.COMPLETED;
      request.reservedQuantity = 0;
      request.updatedAt = new Date().toISOString();
      request.timeline = appendTimeline(
        request,
        REQUEST_STATUS.COMPLETED,
        body.note || 'Delivery confirmed'
      );
      memoryStore.putRequest(request);
      await notifyDeliveryCompleted(request);
    }
    return ok(enrichRequest(request));
  }

  if (status === TASK_STATUS.CANCELLED || status === 'cancelled') {
    assignment.volunteerId = null;
    assignment.status = TASK_STATUS.OPEN;
    memoryStore.putAssignment(assignment);
    if (request && request.status === REQUEST_STATUS.ASSIGNED) {
      request.status = REQUEST_STATUS.APPROVED;
      request.volunteerName = undefined;
      request.assignedVolunteerId = null;
      memoryStore.putRequest(request);
    }
    return ok(enrichRequest(request));
  }

  return fail(400, 'INVALID_STATUS', { message: 'Invalid status' });
}

/**
 * PATCH /requests/:id — { quantity | newQuantity }
 */
function fePatchRequest(event) {
  const { id } = getPathParams(event);
  const body = parseBody(event);
  const request = memoryStore.getRequest(id);
  if (!request) return fail(404, 'REQUEST_NOT_FOUND', { message: 'Request not found' });

  const newQuantity = Number(body.quantity ?? body.newQuantity);
  if (!Number.isFinite(newQuantity) || newQuantity <= 0) {
    return fail(400, 'VALIDATION_ERROR', { message: 'quantity must be positive' });
  }

  const oldQty = request.reservedQuantity || request.quantity;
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
      return fail(409, adjusted.error, { message: adjusted.error });
    }
    request.reservedQuantity = newQuantity;
    const assignment = memoryStore.getAssignmentByRequest(request.id);
    if (assignment) {
      assignment.quantity = newQuantity;
      memoryStore.putAssignment(assignment);
    }
  }

  request.quantity = newQuantity;
  request.updatedAt = new Date().toISOString();
  request.timeline = appendTimeline(
    request,
    request.status,
    `Quantity updated ${oldQty} → ${newQuantity}`
  );
  memoryStore.putRequest(request);
  return ok(enrichRequest(request));
}

/**
 * POST /requests/:id/cancel
 */
function feCancel(event) {
  const { id } = getPathParams(event);
  const request = memoryStore.getRequest(id);
  if (!request) return fail(404, 'REQUEST_NOT_FOUND', { message: 'Request not found' });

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
  request.updatedAt = new Date().toISOString();
  request.timeline = appendTimeline(
    request,
    REQUEST_STATUS.CANCELLED,
    'Cancelled by requester'
  );
  memoryStore.putRequest(request);
  return ok(enrichRequest(request));
}

/**
 * GET /inventory?ngoId=
 */
function feGetInventory(event) {
  const q = getQuery(event);
  const orgId = q.ngoId || q.orgId;
  let orgs = memoryStore.listOrgs({});
  if (orgId) orgs = orgs.filter((o) => o.id === orgId);
  else orgs = orgs.filter((o) => o.verificationStatus === 'verified');

  return ok(
    orgs.map((o) => toFeOrg(o, memoryStore.listResources({ organisationId: o.id })))
  );
}

/**
 * PUT /inventory — { ngoId, item, available }
 */
function fePutInventory(event) {
  const body = parseBody(event);
  const orgId = body.ngoId || body.orgId;
  const type = toInternalItem(body.item) || body.type;
  const available = Number(body.available);

  if (!orgId || !type || !Number.isFinite(available)) {
    return fail(400, 'VALIDATION_ERROR', {
      message: 'ngoId, item, and available are required',
    });
  }

  let resource = memoryStore.listResources({ organisationId: orgId, type })[0];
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
  resource.available = available;
  resource.updatedAt = new Date().toISOString();
  memoryStore.putResource(resource);

  const org = memoryStore.getOrg(orgId);
  return ok(toFeOrg(org, memoryStore.listResources({ organisationId: orgId })));
}

module.exports = {
  feParse,
  feCreateRequest,
  feListRequests,
  feGetMatches,
  feApprove,
  feDecline,
  feClaim,
  feTaskStatus,
  fePatchRequest,
  feCancel,
  feGetInventory,
  fePutInventory,
  buildFeOrgs,
};
