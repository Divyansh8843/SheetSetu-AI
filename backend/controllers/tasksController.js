const { memoryStore } = require('../services/memoryStore');
const { REQUEST_STATUS, TASK_STATUS } = require('../config/tables');
const { notifyDeliveryCompleted } = require('../services/notifications');
const { ok, fail, parseBody, getPathParams, getQuery } = require('../services/http');

/**
 * GET /tasks?status=&volunteerId=
 */
function listTasks(eventOrReq) {
  const q = getQuery(eventOrReq);
  const filter = {};
  if (q.status) filter.status = q.status;
  if (q.volunteerId) filter.volunteerId = q.volunteerId;

  let tasks = memoryStore.listAssignments(filter);

  // Volunteer board: open tasks + own claims
  if (q.board === 'volunteer') {
    tasks = memoryStore.listAssignments({}).filter(
      (t) =>
        t.status === TASK_STATUS.OPEN ||
        (q.volunteerId && t.volunteerId === q.volunteerId)
    );
  }

  return ok({ tasks, count: tasks.length });
}

/**
 * POST /tasks/{id}/claim — conditional write; only one winner (409 otherwise).
 */
function claimTask(eventOrReq) {
  const { id } = getPathParams(eventOrReq);
  const body = parseBody(eventOrReq);
  const volunteerId = body.volunteerId;

  if (!volunteerId) {
    return fail(400, 'VOLUNTEER_REQUIRED', { message: 'volunteerId is required' });
  }

  const result = memoryStore.claimAssignment(id, volunteerId);
  if (!result.ok) {
    return fail(result.statusCode || 409, result.error, {
      message: result.message || 'Claim failed',
    });
  }

  const assignment = result.assignment;
  const request = memoryStore.getRequest(assignment.requestId);
  if (request) {
    request.status = REQUEST_STATUS.ASSIGNED;
    request.assignedVolunteerId = volunteerId;
    request.assignedAt = new Date().toISOString();
    memoryStore.putRequest(request);
  }

  return ok({
    assignment,
    request,
    message: 'Task claimed successfully',
  });
}

/**
 * POST /tasks/{id}/status — in_transit | completed | cancelled
 */
async function updateTaskStatus(eventOrReq) {
  const { id } = getPathParams(eventOrReq);
  const body = parseBody(eventOrReq);
  const status = body.status;

  const allowed = [
    TASK_STATUS.IN_TRANSIT,
    TASK_STATUS.COMPLETED,
    TASK_STATUS.CANCELLED,
  ];
  if (!allowed.includes(status)) {
    return fail(400, 'INVALID_STATUS', {
      message: `status must be one of: ${allowed.join(', ')}`,
    });
  }

  const assignment = memoryStore.getAssignment(id);
  if (!assignment) return fail(404, 'TASK_NOT_FOUND');

  const request = memoryStore.getRequest(assignment.requestId);

  if (status === TASK_STATUS.IN_TRANSIT) {
    if (![TASK_STATUS.CLAIMED, TASK_STATUS.IN_TRANSIT].includes(assignment.status)) {
      return fail(409, 'INVALID_STATUS', {
        message: `Cannot move to in_transit from ${assignment.status}`,
      });
    }
    assignment.status = TASK_STATUS.IN_TRANSIT;
    assignment.inTransitAt = new Date().toISOString();
    if (request) {
      request.status = REQUEST_STATUS.IN_TRANSIT;
      memoryStore.putRequest(request);
    }
    memoryStore.putAssignment(assignment);
    return ok({ assignment, request });
  }

  if (status === TASK_STATUS.COMPLETED) {
    if (
      ![TASK_STATUS.IN_TRANSIT, TASK_STATUS.CLAIMED].includes(assignment.status)
    ) {
      return fail(409, 'INVALID_STATUS', {
        message: `Cannot complete from ${assignment.status}`,
      });
    }

    const qty = assignment.quantity;
    const distributed = memoryStore.distributeStock({
      organisationId: assignment.organisationId,
      type: assignment.item,
      quantity: qty,
    });

    if (!distributed.ok) {
      return fail(409, distributed.error);
    }

    assignment.status = TASK_STATUS.COMPLETED;
    assignment.completedAt = new Date().toISOString();
    memoryStore.putAssignment(assignment);

    if (request) {
      request.status = REQUEST_STATUS.COMPLETED;
      request.reservedQuantity = 0;
      request.completedAt = assignment.completedAt;
      memoryStore.putRequest(request);
    }

    const notification = request
      ? await notifyDeliveryCompleted(request)
      : null;

    return ok({
      assignment,
      request,
      resource: distributed.resource,
      notification,
      message: 'Delivery confirmed; stock moved to distributed',
    });
  }

  // cancelled by volunteer — reopen task, keep reservation
  if (status === TASK_STATUS.CANCELLED) {
    assignment.volunteerId = null;
    assignment.status = TASK_STATUS.OPEN;
    assignment.cancelledAt = new Date().toISOString();
    delete assignment.claimedAt;
    delete assignment.inTransitAt;
    memoryStore.putAssignment(assignment);

    if (request && request.status === REQUEST_STATUS.ASSIGNED) {
      request.status = REQUEST_STATUS.APPROVED;
      request.assignedVolunteerId = null;
      memoryStore.putRequest(request);
    }

    return ok({
      assignment,
      request,
      message: 'Volunteer cancelled; task reopened for others',
    });
  }

  return fail(400, 'INVALID_STATUS');
}

module.exports = { listTasks, claimTask, updateTaskStatus };
