const { v4: uuidv4 } = require('uuid');
const { store } = require('../services/store');
const { parseRequestMessage } = require('../agents/parse');
const { distanceKm } = require('../services/geo');
const { ok, fail, parseBody, getQuery, getPathParams } = require('../services/http');
const { appendTimeline, toFeStatus, toFeItem, toFeUrgency, locationLabel } = require('../services/feMap');

const ITEM_TO_INTERNAL = { blankets: 'blanket', jackets: 'jacket', sweaters: 'sweater', winter_kits: 'winter_kit' };
const STATUS_TO_INTERNAL = { SUBMITTED: 'submitted', MATCHED: 'matched', APPROVED: 'approved', ASSIGNED: 'assigned', IN_TRANSIT: 'in_transit', COMPLETED: 'completed', CANCELLED: 'cancelled' };

function internalItem(v) { return ITEM_TO_INTERNAL[v] || v || null; }
function internalStatus(v) { return STATUS_TO_INTERNAL[v] || String(v || '').toLower(); }
function internalUrgency(v) { return ({ LOW: 'low', MEDIUM: 'medium', HIGH: 'high', CRITICAL: 'high' }[v] || String(v || 'medium').toLowerCase()); }

function feRequest(r, org) {
  if (!r) return null;
  return {
    id: r.id,
    requesterName: r.requesterName || 'Shelter Coordinator',
    rawInput: r.rawInput,
    item: toFeItem(r.item),
    quantity: r.quantity,
    reservedQuantity: r.reservedQuantity || 0,
    location: locationLabel(r.location),
    urgency: toFeUrgency(r.urgency),
    status: toFeStatus(r.status),
    suggestedNgoId: r.matchedOrgId || r.approvedOrgId || r.suggestedNgoId || '',
    declinedNgoIds: r.declinedNgoIds || [],
    declineReason: r.declineReason,
    aiReason: r.matchReason || r.aiReason || 'Matched by stock and distance',
    distanceKm: r.distanceKm ?? org?.location?.distanceKm ?? 0,
    volunteerName: r.volunteerName || r.assignedVolunteerId || undefined,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt || r.createdAt,
    timeline: r.timeline || [],
  };
}

async function feOrg(org) {
  const resources = await store.listResources({ organisationId: org.id });
  const inventory = { blankets: { available: 0, reserved: 0, distributed: 0, capacity: 0 }, jackets: { available: 0, reserved: 0, distributed: 0, capacity: 0 }, sweaters: { available: 0, reserved: 0, distributed: 0, capacity: 0 }, winter_kits: { available: 0, reserved: 0, distributed: 0, capacity: 0 } };
  for (const resource of resources) {
    const key = toFeItem(resource.type);
    if (!inventory[key]) continue;
    inventory[key] = { available: resource.available || 0, reserved: resource.reserved || 0, distributed: resource.distributed || 0, capacity: (resource.available || 0) + (resource.reserved || 0) + (resource.distributed || 0) + 50 };
  }
  return { id: org.id, name: org.name, area: org.location?.label || org.location?.city || 'Gwalior', distanceKm: org.distanceKm ?? 3, isDemoData: true, inventory };
}

async function findMatches(request) {
  const orgs = await store.listOrgs({ verificationStatus: 'verified' });
  const centres = [];
  for (const org of orgs) {
    const resources = await store.listResources({ organisationId: org.id, type: request.item });
    const resource = resources[0];
    if (!resource) continue;
    const available = resource.available || 0;
    if (!(request.declinedNgoIds || []).includes(org.id) && available > 0) {
      const dist = distanceKm(request.location, org.location);
      const shortage = Math.max(0, request.quantity - available);
      centres.push({ organisationId: org.id, name: org.name, available, shortage, distanceKm: Number.isFinite(dist) ? Number(dist.toFixed(2)) : 9999, isDemo: !!org.isDemo, partial: shortage > 0, fullMatch: available >= request.quantity, reason: available >= request.quantity ? `Has ${available} ${request.item}(s); ~${dist.toFixed(1)} km away` : `Partial: only ${available}/${request.quantity} ${request.item}(s); shortage ${shortage}` });
    }
  }
  centres.sort((a, b) => (a.fullMatch !== b.fullMatch ? (a.fullMatch ? -1 : 1) : b.available - a.available || a.distanceKm - b.distanceKm));
  return centres;
}

async function feParse(event) {
  const body = parseBody(event);
  const text = body.text || body.message;
  if (!text || typeof text !== 'string') return fail(400, 'MESSAGE_REQUIRED', { message: 'text is required' });
  const draft = await parseRequestMessage({ message: text, language: body.language });
  const previous = body.previous || {};
  const item = draft.item ? toFeItem(draft.item) : previous.item;
  const quantity = draft.quantity ?? previous.quantity;
  const location = draft.location?.label || draft.location || previous.location;
  const urgency = draft.urgency ? toFeUrgency(draft.urgency) : previous.urgency;
  const missing = [];
  if (!item) missing.push('item');
  if (!quantity || quantity <= 0) missing.push('quantity');
  if (!location) missing.push('location');
  return ok({ item: item || undefined, quantity: quantity || undefined, location: location || undefined, urgency: urgency || undefined, missing_fields: missing, needs_confirmation: true, parser: draft.parser });
}

async function feCreateRequest(event) {
  const body = parseBody(event);
  const item = internalItem(body.item);
  const quantity = Number(body.quantity);
  const urgency = internalUrgency(body.urgency);
  if (!item || !Number.isFinite(quantity) || quantity <= 0 || quantity > 500 || !body.location) return fail(400, 'VALIDATION_ERROR', { message: 'item, quantity 1-500, and location are required' });
  const location = typeof body.location === 'string' ? { label: body.location, city: 'Gwalior', lat: 26.2183, lng: 78.1828 } : body.location;
  const now = new Date().toISOString();
  const request = { id: `REQ-${Date.now().toString().slice(-6)}-${uuidv4().slice(0, 4)}`, requesterId: body.requesterId || 'user-requester-1', requesterName: body.requesterName || 'Shelter Coordinator', rawInput: body.rawInput, item, quantity, location, urgency, status: 'submitted', peopleAffected: quantity, language: body.language || 'en', createdAt: now, updatedAt: now, duplicateFlag: false, matchedOrgId: null, approvedOrgId: null, reservedQuantity: 0, shortage: 0, declinedNgoIds: [], timeline: [{ status: 'SUBMITTED', timestamp: now, note: 'Request logged via SheetSetu chat' }] };
  const recent = await store.listRequests({ requesterId: request.requesterId });
  request.duplicateFlag = recent.some(r => r.item === item && r.location?.label === location.label && r.quantity === quantity && r.status !== 'completed' && r.status !== 'cancelled');
  const centres = await findMatches(request);
  if (centres.length) {
    const first = centres[0];
    request.status = 'matched'; request.matchedOrgId = first.organisationId; request.suggestedNgoId = first.organisationId; request.matchReason = first.reason; request.aiReason = first.reason; request.distanceKm = first.distanceKm; request.shortage = first.shortage;
    request.timeline = appendTimeline(request, 'matched', `Suggested ${first.name}`);
  }
  await store.putRequest(request);
  const org = request.matchedOrgId ? await store.getOrg(request.matchedOrgId) : null;
  return ok(feRequest(request, org), 201);
}

async function feListRequests(event) {
  const q = getQuery(event);
  let requests = await store.listRequests({});
  if (q.status) requests = requests.filter(r => r.status === STATUS_TO_INTERNAL[q.status] || r.status === q.status);
  if (q.ngoId || q.orgId) requests = requests.filter(r => r.matchedOrgId === (q.ngoId || q.orgId) || r.approvedOrgId === (q.ngoId || q.orgId));
  const output = [];
  for (const r of requests) { const orgId = r.matchedOrgId || r.approvedOrgId; output.push(feRequest(r, orgId ? await store.getOrg(orgId) : null)); }
  return ok(output);
}

async function feGetMatches(event) {
  const { requestId, id } = getPathParams(event); const rid = requestId || id;
  const request = await store.getRequest(rid); if (!request) return fail(404, 'REQUEST_NOT_FOUND', { message: 'Request not found' });
  const centres = await findMatches(request); const best = centres[0] || null;
  const suggestedNgo = best ? await feOrg(await store.getOrg(best.organisationId)) : null;
  return ok({ requestId: rid, suggestedNgo, reason: best?.reason || 'No verified centre with stock', hasShortage: (best?.shortage || 0) > 0, available: best?.available || 0, excludedNgoIds: request.declinedNgoIds || [] });
}

async function feApprove(event) {
  const { id } = getPathParams(event); const body = parseBody(event);
  const request = await store.getRequest(id); if (!request) return fail(404, 'REQUEST_NOT_FOUND', { message: 'Request not found' });
  if (!['submitted', 'matched'].includes(request.status)) return fail(409, 'INVALID_STATUS', { message: `Cannot approve from ${request.status}` });
  const orgId = body.orgId || request.matchedOrgId || request.suggestedNgoId; if (!orgId) return fail(400, 'ORG_REQUIRED', { message: 'No NGO to approve' });
  const org = await store.getOrg(orgId); if (!org || org.verificationStatus !== 'verified') return fail(403, 'UNVERIFIED_ORGANISATION', { message: 'Unverified organisation' });
  const reserveQty = Math.min(request.quantity, (await store.listResources({ organisationId: orgId, type: request.item }))[0]?.available || 0);
  if (reserveQty <= 0) return fail(409, 'INSUFFICIENT_STOCK', { message: 'Already claimed' });
  const reservation = await store.reserveStock({ organisationId: orgId, type: request.item, quantity: reserveQty });
  if (!reservation.ok) return fail(409, reservation.error, { message: 'Already claimed' });
  const now = new Date().toISOString();
  Object.assign(request, { status: 'approved', approvedOrgId: orgId, matchedOrgId: orgId, suggestedNgoId: orgId, reservedQuantity: reserveQty, shortage: Math.max(0, request.quantity - reserveQty), updatedAt: now, timeline: appendTimeline(request, 'approved', `Reserved ${reserveQty} ${toFeItem(request.item)} at ${org.name}`) });
  await store.putRequest(request);
  const assignment = { id: uuidv4(), requestId: request.id, volunteerId: null, organisationId: orgId, pickup: org.location, dropOff: request.location, item: request.item, quantity: reserveQty, status: 'open', createdAt: now }; await store.putAssignment(assignment);
  return ok(feRequest(request, org));
}

async function feDecline(event) {
  const { id } = getPathParams(event); const body = parseBody(event);
  const request = await store.getRequest(id); if (!request) return fail(404, 'REQUEST_NOT_FOUND', { message: 'Request not found' });
  const declinedId = request.matchedOrgId || request.suggestedNgoId;
  request.declinedNgoIds = [...new Set([...(request.declinedNgoIds || []), ...(declinedId ? [declinedId] : [])])]; request.declineReason = body.reason || 'declined';
  if (request.reservedQuantity > 0 && request.approvedOrgId) await store.releaseStock({ organisationId: request.approvedOrgId, type: request.item, quantity: request.reservedQuantity });
  const assignment = await store.getAssignmentByRequest(request.id); if (assignment && !['completed', 'cancelled'].includes(assignment.status)) { assignment.status = 'cancelled'; await store.putAssignment(assignment); }
  request.status = 'matched'; request.approvedOrgId = null; request.matchedOrgId = null; request.reservedQuantity = 0; request.updatedAt = new Date().toISOString();
  const centres = await findMatches(request); if (centres.length) { const next = centres[0]; request.matchedOrgId = next.organisationId; request.suggestedNgoId = next.organisationId; request.matchReason = next.reason; request.aiReason = next.reason; request.distanceKm = next.distanceKm; request.shortage = next.shortage; }
  request.timeline = appendTimeline(request, 'matched', body.reason || 'NGO declined; returned to matching'); await store.putRequest(request);
  const org = request.matchedOrgId ? await store.getOrg(request.matchedOrgId) : null; return ok(feRequest(request, org));
}

async function feClaim(event) {
  const { id } = getPathParams(event); const body = parseBody(event); const volunteer = body.volunteerName || body.volunteerId || 'Volunteer';
  const assignment = (await store.getAssignmentByRequest(id)) || (await store.getAssignment(id)); if (!assignment) return fail(404, 'TASK_NOT_FOUND', { message: 'Task not found' });
  const result = await store.claimAssignment(assignment.id, volunteer); if (!result.ok) return fail(result.statusCode || 409, result.error, { message: 'Already claimed' });
  const request = await store.getRequest(assignment.requestId); if (!request) return fail(404, 'REQUEST_NOT_FOUND', { message: 'Request not found' });
  Object.assign(request, { status: 'assigned', assignedVolunteerId: volunteer, volunteerName: volunteer, updatedAt: new Date().toISOString(), timeline: appendTimeline(request, 'assigned', `Claimed by ${volunteer}`) }); await store.putRequest(request);
  const org = request.approvedOrgId ? await store.getOrg(request.approvedOrgId) : null; return ok(feRequest(request, org));
}

async function feTaskStatus(event) {
  const { id } = getPathParams(event); const body = parseBody(event); const feStatus = String(body.status || '').toUpperCase();
  const assignment = (await store.getAssignmentByRequest(id)) || (await store.getAssignment(id)); if (!assignment) return fail(404, 'TASK_NOT_FOUND', { message: 'Task not found' });
  const request = await store.getRequest(assignment.requestId); if (!request) return fail(404, 'REQUEST_NOT_FOUND', { message: 'Request not found' });
  if (feStatus === 'IN_TRANSIT') {
    if (request.status !== 'assigned') return fail(404, 'INVALID_STATUS', { message: 'Task not in assigned state' });
    assignment.status = 'in_transit'; assignment.inTransitAt = new Date().toISOString(); await store.putAssignment(assignment); request.status = 'in_transit'; request.updatedAt = new Date().toISOString(); request.timeline = appendTimeline(request, 'in_transit', body.note || 'Picked up and en route'); await store.putRequest(request);
  } else if (feStatus === 'COMPLETED') {
    if (!['assigned', 'in_transit'].includes(request.status)) return fail(404, 'INVALID_STATUS', { message: 'Task already finalized' });
    const distributed = await store.distributeStock({ organisationId: assignment.organisationId, type: assignment.item, quantity: request.reservedQuantity || assignment.quantity }); if (!distributed.ok) return fail(409, distributed.error);
    assignment.status = 'completed'; assignment.completedAt = new Date().toISOString(); await store.putAssignment(assignment); request.status = 'completed'; request.reservedQuantity = 0; request.updatedAt = new Date().toISOString(); request.timeline = appendTimeline(request, 'completed', body.note || 'Delivery confirmed'); await store.putRequest(request);
  } else if (feStatus === 'CANCELLED') {
    assignment.volunteerId = null; assignment.status = 'open'; await store.putAssignment(assignment); if (request.status === 'assigned') { request.status = 'approved'; request.volunteerName = undefined; request.assignedVolunteerId = null; await store.putRequest(request); }
  } else return fail(400, 'INVALID_STATUS', { message: 'Invalid status' });
  const org = request.approvedOrgId ? await store.getOrg(request.approvedOrgId) : null; return ok(feRequest(request, org));
}

async function fePatchRequest(event) {
  const { id } = getPathParams(event); const body = parseBody(event); const request = await store.getRequest(id); if (!request) return fail(404, 'REQUEST_NOT_FOUND', { message: 'Request not found' });
  const quantity = Number(body.quantity ?? body.newQuantity); if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 500) return fail(400, 'VALIDATION_ERROR', { message: 'quantity must be between 1 and 500' });
  const old = request.quantity;
  if (request.approvedOrgId && request.reservedQuantity > 0 && ['approved', 'assigned', 'in_transit'].includes(request.status)) {
    const adjusted = await store.adjustReservation({ organisationId: request.approvedOrgId, type: request.item, oldQuantity: request.reservedQuantity, newQuantity: quantity }); if (!adjusted.ok) return fail(400, adjusted.error, { message: adjusted.error }); request.reservedQuantity = quantity;
    const assignment = await store.getAssignmentByRequest(request.id); if (assignment) { assignment.quantity = quantity; await store.putAssignment(assignment); }
  }
  request.quantity = quantity; request.updatedAt = new Date().toISOString(); request.timeline = appendTimeline(request, request.status, `Quantity updated ${old} → ${quantity}`); await store.putRequest(request); const org = request.approvedOrgId ? await store.getOrg(request.approvedOrgId) : null; return ok(feRequest(request, org));
}

async function feCancel(event) {
  const { id } = getPathParams(event); const request = await store.getRequest(id); if (!request) return fail(404, 'REQUEST_NOT_FOUND', { message: 'Request not found' });
  if (request.status === 'completed' || request.status === 'cancelled') return fail(404, 'ALREADY_FINALIZED', { message: 'Request is already finalized' });
  if (request.reservedQuantity > 0 && request.approvedOrgId) await store.releaseStock({ organisationId: request.approvedOrgId, type: request.item, quantity: request.reservedQuantity });
  request.status = 'cancelled'; request.reservedQuantity = 0; request.updatedAt = new Date().toISOString(); request.timeline = appendTimeline(request, 'cancelled', 'Cancelled by requester'); await store.putRequest(request);
  const assignment = await store.getAssignmentByRequest(request.id); if (assignment && !['completed', 'cancelled'].includes(assignment.status)) { assignment.status = 'cancelled'; await store.putAssignment(assignment); }
  const org = request.approvedOrgId ? await store.getOrg(request.approvedOrgId) : null; return ok(feRequest(request, org));
}

async function feGetInventory(event) {
  const q = getQuery(event); const orgId = q.ngoId || q.orgId; let orgs = await store.listOrgs({}); if (orgId) orgs = orgs.filter(o => o.id === orgId); else orgs = orgs.filter(o => o.verificationStatus === 'verified');
  const output = []; for (const org of orgs) output.push(await feOrg(org)); return ok(output);
}

async function fePutInventory(event) {
  const body = parseBody(event); const orgId = body.ngoId || body.orgId; const item = internalItem(body.item) || body.type; const available = Number(body.available);
  if (!orgId || !item || !Number.isFinite(available) || available < 0) return fail(400, 'VALIDATION_ERROR', { message: 'ngoId, item, and available >= 0 are required' });
  const org = await store.getOrg(orgId); if (!org) return fail(404, 'ORG_NOT_FOUND'); if (org.verificationStatus !== 'verified') return fail(403, 'UNVERIFIED_ORGANISATION');
  const resources = await store.listResources({ organisationId: orgId, type: item }); let resource = resources[0];
  if (!resource) resource = { id: `res-${orgId}-${item}`, organisationId: orgId, type: item, available: 0, reserved: 0, distributed: 0 };
  resource.available = available; resource.updatedAt = new Date().toISOString(); await store.putResource(resource); return ok(await feOrg(org));
}

async function feAdminOverview() {
  const requests = await store.listRequests({}); const orgs = await store.listOrgs({}); const resources = await store.listResources({}); const assignments = await store.listAssignments({});
  const byStatus = {}; for (const r of requests) byStatus[r.status] = (byStatus[r.status] || 0) + 1;
  const duplicates = requests.filter(r => r.duplicateFlag); const pending = orgs.filter(o => o.verificationStatus !== 'verified');
  return ok({ summary: { requests: requests.length, byStatus, openTasks: assignments.filter(a => a.status === 'open').length, unmetCount: requests.filter(r => r.shortage > 0 || r.status === 'submitted').length, duplicateCount: duplicates.length, pendingOrgCount: pending.length }, unmetNeeds: requests.filter(r => r.shortage > 0), duplicates, pendingOrganisations: pending, stockByOrg: orgs.map(o => ({ organisationId: o.id, name: o.name, isDemo: o.isDemo, verificationStatus: o.verificationStatus, inventory: resources.filter(r => r.organisationId === o.id) })), safetyNotice: 'Demo data labelled. Not an emergency service — for danger to life call 112.' });
}

module.exports = { feParse, feCreateRequest, feListRequests, feGetMatches, feApprove, feDecline, feClaim, feTaskStatus, fePatchRequest, feCancel, feGetInventory, fePutInventory, feAdminOverview };
