/**
 * DynamoDB-backed store (USE_MEMORY_STORE=false).
 * Mirrors memoryStore operations used by controllers.
 */

const {
  GetCommand,
  PutCommand,
  ScanCommand,
  QueryCommand,
  UpdateCommand,
} = require('@aws-sdk/lib-dynamodb');
const { getDocClient } = require('../config/aws');
const { TABLES, TASK_STATUS } = require('../config/tables');

function doc() {
  const client = getDocClient();
  if (!client) throw new Error('DynamoDB client not available');
  return client;
}

async function getById(table, id) {
  const out = await doc().send(new GetCommand({ TableName: table, Key: { id } }));
  return out.Item || null;
}

async function putItem(table, item) {
  await doc().send(new PutCommand({ TableName: table, Item: item }));
  return item;
}

async function scanAll(table, filterFn) {
  const items = [];
  let ExclusiveStartKey;
  do {
    const out = await doc().send(
      new ScanCommand({ TableName: table, ExclusiveStartKey })
    );
    items.push(...(out.Items || []));
    ExclusiveStartKey = out.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return filterFn ? items.filter(filterFn) : items;
}

const dynamoStore = {
  async getUser(id) {
    return getById(TABLES.USERS, id);
  },
  async listUsers(filter = {}) {
    return scanAll(TABLES.USERS, (u) => !filter.role || u.role === filter.role);
  },
  async getOrg(id) {
    return getById(TABLES.ORGS, id);
  },
  async listOrgs(filter = {}) {
    return scanAll(
      TABLES.ORGS,
      (o) =>
        !filter.verificationStatus ||
        o.verificationStatus === filter.verificationStatus
    );
  },
  async getResource(id) {
    return getById(TABLES.RESOURCES, id);
  },
  async listResources(filter = {}) {
    if (filter.organisationId) {
      const out = await doc().send(
        new QueryCommand({
          TableName: TABLES.RESOURCES,
          IndexName: 'organisationId-index',
          KeyConditionExpression: 'organisationId = :oid',
          ExpressionAttributeValues: { ':oid': filter.organisationId },
        })
      );
      const items = out.Items || [];
      return filter.type ? items.filter((r) => r.type === filter.type) : items;
    }
    return scanAll(TABLES.RESOURCES, (r) => {
      if (filter.type && r.type !== filter.type) return false;
      return true;
    });
  },
  async putResource(resource) {
    return putItem(TABLES.RESOURCES, resource);
  },

  /**
   * Conditional reservation: available >= quantity
   */
  async reserveStock({ organisationId, type, quantity }) {
    const resources = await this.listResources({ organisationId, type });
    const resource = resources[0];
    if (!resource) return { ok: false, error: 'RESOURCE_NOT_FOUND' };

    try {
      const out = await doc().send(
        new UpdateCommand({
          TableName: TABLES.RESOURCES,
          Key: { id: resource.id },
          ConditionExpression: 'available >= :q',
          UpdateExpression:
            'SET available = available - :q, reserved = reserved + :q, updatedAt = :ts',
          ExpressionAttributeValues: {
            ':q': quantity,
            ':ts': new Date().toISOString(),
          },
          ReturnValues: 'ALL_NEW',
        })
      );
      return { ok: true, resource: out.Attributes };
    } catch (err) {
      if (err.name === 'ConditionalCheckFailedException') {
        return {
          ok: false,
          error: 'INSUFFICIENT_STOCK',
          available: resource.available,
          resource,
        };
      }
      throw err;
    }
  },

  async releaseStock({ organisationId, type, quantity }) {
    const resources = await this.listResources({ organisationId, type });
    const resource = resources[0];
    if (!resource) return { ok: false, error: 'RESOURCE_NOT_FOUND' };
    const releaseQty = Math.min(quantity, resource.reserved);
    const out = await doc().send(
      new UpdateCommand({
        TableName: TABLES.RESOURCES,
        Key: { id: resource.id },
        UpdateExpression:
          'SET reserved = reserved - :q, available = available + :q, updatedAt = :ts',
        ExpressionAttributeValues: {
          ':q': releaseQty,
          ':ts': new Date().toISOString(),
        },
        ReturnValues: 'ALL_NEW',
      })
    );
    return { ok: true, resource: out.Attributes, released: releaseQty };
  },

  async distributeStock({ organisationId, type, quantity }) {
    const resources = await this.listResources({ organisationId, type });
    const resource = resources[0];
    if (!resource) return { ok: false, error: 'RESOURCE_NOT_FOUND' };
    const qty = Math.min(quantity, resource.reserved);
    const out = await doc().send(
      new UpdateCommand({
        TableName: TABLES.RESOURCES,
        Key: { id: resource.id },
        UpdateExpression:
          'SET reserved = reserved - :q, distributed = if_not_exists(distributed, :z) + :q, updatedAt = :ts',
        ExpressionAttributeValues: {
          ':q': qty,
          ':z': 0,
          ':ts': new Date().toISOString(),
        },
        ReturnValues: 'ALL_NEW',
      })
    );
    return { ok: true, resource: out.Attributes, distributed: qty };
  },

  async adjustReservation({ organisationId, type, oldQuantity, newQuantity }) {
    const delta = newQuantity - oldQuantity;
    if (delta === 0) {
      const resources = await this.listResources({ organisationId, type });
      return { ok: true, resource: resources[0] };
    }
    if (delta > 0) {
      return this.reserveStock({ organisationId, type, quantity: delta });
    }
    return this.releaseStock({ organisationId, type, quantity: -delta });
  },

  async getRequest(id) {
    return getById(TABLES.REQUESTS, id);
  },
  async listRequests(filter = {}) {
    return scanAll(TABLES.REQUESTS, (r) => {
      if (filter.status && r.status !== filter.status) return false;
      if (filter.requesterId && r.requesterId !== filter.requesterId) return false;
      if (
        filter.orgId &&
        r.matchedOrgId !== filter.orgId &&
        r.approvedOrgId !== filter.orgId
      ) {
        return false;
      }
      return true;
    });
  },
  async putRequest(request) {
    return putItem(TABLES.REQUESTS, request);
  },

  async getAssignment(id) {
    return getById(TABLES.ASSIGNMENTS, id);
  },
  async getAssignmentByRequest(requestId) {
    const out = await doc().send(
      new QueryCommand({
        TableName: TABLES.ASSIGNMENTS,
        IndexName: 'requestId-index',
        KeyConditionExpression: 'requestId = :rid',
        ExpressionAttributeValues: { ':rid': requestId },
      })
    );
    return (out.Items && out.Items[0]) || null;
  },
  async listAssignments(filter = {}) {
    return scanAll(TABLES.ASSIGNMENTS, (a) => {
      if (filter.status && a.status !== filter.status) return false;
      if (filter.volunteerId && a.volunteerId !== filter.volunteerId) return false;
      return true;
    });
  },
  async putAssignment(assignment) {
    return putItem(TABLES.ASSIGNMENTS, assignment);
  },

  /**
   * Conditional claim — only if status=open and volunteerId not set
   */
  async claimAssignment(assignmentId, volunteerId) {
    try {
      const out = await doc().send(
        new UpdateCommand({
          TableName: TABLES.ASSIGNMENTS,
          Key: { id: assignmentId },
          ConditionExpression:
            '#s = :open AND (attribute_not_exists(volunteerId) OR volunteerId = :null)',
          UpdateExpression:
            'SET volunteerId = :vid, #s = :claimed, claimedAt = :ts',
          ExpressionAttributeNames: { '#s': 'status' },
          ExpressionAttributeValues: {
            ':open': TASK_STATUS.OPEN,
            ':claimed': TASK_STATUS.CLAIMED,
            ':vid': volunteerId,
            ':null': null,
            ':ts': new Date().toISOString(),
          },
          ReturnValues: 'ALL_NEW',
        })
      );
      return { ok: true, assignment: out.Attributes };
    } catch (err) {
      if (err.name === 'ConditionalCheckFailedException') {
        const existing = await this.getAssignment(assignmentId);
        if (!existing) return { ok: false, statusCode: 404, error: 'TASK_NOT_FOUND' };
        return {
          ok: false,
          statusCode: 409,
          error: 'ALREADY_CLAIMED',
          message: 'already claimed',
        };
      }
      throw err;
    }
  },

  async reset() {
    throw new Error('reset() is only supported for in-memory store');
  },

  snapshot() {
    return { mode: 'dynamodb', note: 'Use AWS console / scans for inspection' };
  },
};

module.exports = { dynamoStore };
