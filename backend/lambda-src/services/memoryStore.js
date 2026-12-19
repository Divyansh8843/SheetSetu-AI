/**
 * In-memory store that mirrors DynamoDB collections.
 * Default for local Day 1–2 so Member A can integrate without AWS.
 */

const seed = require('../data/seed.json');

function clone(data) {
  return JSON.parse(JSON.stringify(data));
}

function createMemoryStore() {
  const db = {
    users: clone(seed.users),
    organisations: clone(seed.organisations),
    resources: clone(seed.resources),
    requests: clone(seed.requests),
    assignments: clone(seed.assignments || []),
  };

  return {
    reset() {
      db.users = clone(seed.users);
      db.organisations = clone(seed.organisations);
      db.resources = clone(seed.resources);
      db.requests = clone(seed.requests);
      db.assignments = clone(seed.assignments || []);
    },

    // Users
    getUser(id) {
      return db.users.find((u) => u.id === id) || null;
    },
    listUsers(filter = {}) {
      return db.users.filter((u) => {
        if (filter.role && u.role !== filter.role) return false;
        return true;
      });
    },

    // Organisations
    getOrg(id) {
      return db.organisations.find((o) => o.id === id) || null;
    },
    listOrgs(filter = {}) {
      return db.organisations.filter((o) => {
        if (filter.verificationStatus && o.verificationStatus !== filter.verificationStatus) {
          return false;
        }
        return true;
      });
    },

    // Resources
    getResource(id) {
      return db.resources.find((r) => r.id === id) || null;
    },
    listResources(filter = {}) {
      return db.resources.filter((r) => {
        if (filter.organisationId && r.organisationId !== filter.organisationId) return false;
        if (filter.type && r.type !== filter.type) return false;
        return true;
      });
    },
    putResource(resource) {
      const idx = db.resources.findIndex((r) => r.id === resource.id);
      if (idx >= 0) db.resources[idx] = resource;
      else db.resources.push(resource);
      return resource;
    },

    /**
     * Atomic-ish reservation for memory store (single-threaded Node).
     * Returns { ok, resource, error }.
     */
    reserveStock({ organisationId, type, quantity }) {
      const resource = db.resources.find(
        (r) => r.organisationId === organisationId && r.type === type
      );
      if (!resource) {
        return { ok: false, error: 'RESOURCE_NOT_FOUND' };
      }
      if (resource.available < quantity) {
        return {
          ok: false,
          error: 'INSUFFICIENT_STOCK',
          available: resource.available,
          resource,
        };
      }
      resource.available -= quantity;
      resource.reserved += quantity;
      resource.updatedAt = new Date().toISOString();
      return { ok: true, resource };
    },

    releaseStock({ organisationId, type, quantity }) {
      const resource = db.resources.find(
        (r) => r.organisationId === organisationId && r.type === type
      );
      if (!resource) return { ok: false, error: 'RESOURCE_NOT_FOUND' };
      const releaseQty = Math.min(quantity, resource.reserved);
      resource.reserved -= releaseQty;
      resource.available += releaseQty;
      resource.updatedAt = new Date().toISOString();
      return { ok: true, resource, released: releaseQty };
    },

    distributeStock({ organisationId, type, quantity }) {
      const resource = db.resources.find(
        (r) => r.organisationId === organisationId && r.type === type
      );
      if (!resource) return { ok: false, error: 'RESOURCE_NOT_FOUND' };
      const qty = Math.min(quantity, resource.reserved);
      resource.reserved -= qty;
      resource.distributed += qty;
      resource.updatedAt = new Date().toISOString();
      return { ok: true, resource, distributed: qty };
    },

    adjustReservation({ organisationId, type, oldQuantity, newQuantity }) {
      const resource = db.resources.find(
        (r) => r.organisationId === organisationId && r.type === type
      );
      if (!resource) return { ok: false, error: 'RESOURCE_NOT_FOUND' };
      const delta = newQuantity - oldQuantity;
      if (delta > 0) {
        if (resource.available < delta) {
          return { ok: false, error: 'INSUFFICIENT_STOCK', available: resource.available };
        }
        resource.available -= delta;
        resource.reserved += delta;
      } else if (delta < 0) {
        const release = Math.min(-delta, resource.reserved);
        resource.reserved -= release;
        resource.available += release;
      }
      resource.updatedAt = new Date().toISOString();
      return { ok: true, resource };
    },

    // Requests
    getRequest(id) {
      return db.requests.find((r) => r.id === id) || null;
    },
    listRequests(filter = {}) {
      return db.requests.filter((r) => {
        if (filter.status && r.status !== filter.status) return false;
        if (filter.requesterId && r.requesterId !== filter.requesterId) return false;
        if (filter.orgId && r.matchedOrgId !== filter.orgId && r.approvedOrgId !== filter.orgId) {
          return false;
        }
        return true;
      });
    },
    putRequest(request) {
      const idx = db.requests.findIndex((r) => r.id === request.id);
      if (idx >= 0) db.requests[idx] = request;
      else db.requests.push(request);
      return request;
    },

    // Assignments
    getAssignment(id) {
      return db.assignments.find((a) => a.id === id) || null;
    },
    getAssignmentByRequest(requestId) {
      return db.assignments.find((a) => a.requestId === requestId) || null;
    },
    listAssignments(filter = {}) {
      return db.assignments.filter((a) => {
        if (filter.status && a.status !== filter.status) return false;
        if (filter.volunteerId && a.volunteerId !== filter.volunteerId) return false;
        return true;
      });
    },
    putAssignment(assignment) {
      const idx = db.assignments.findIndex((a) => a.id === assignment.id);
      if (idx >= 0) db.assignments[idx] = assignment;
      else db.assignments.push(assignment);
      return assignment;
    },

    /**
     * Conditional claim: only succeeds if status === 'open' and no volunteer yet.
     */
    claimAssignment(assignmentId, volunteerId) {
      const assignment = db.assignments.find((a) => a.id === assignmentId);
      if (!assignment) return { ok: false, statusCode: 404, error: 'TASK_NOT_FOUND' };
      if (assignment.status !== 'open' || assignment.volunteerId) {
        return {
          ok: false,
          statusCode: 409,
          error: 'ALREADY_CLAIMED',
          message: 'already claimed',
        };
      }
      assignment.volunteerId = volunteerId;
      assignment.status = 'claimed';
      assignment.claimedAt = new Date().toISOString();
      return { ok: true, assignment };
    },

    /** Snapshot for debugging / admin */
    snapshot() {
      return clone(db);
    },
  };
}

const memoryStore = createMemoryStore();

module.exports = { memoryStore, createMemoryStore };
