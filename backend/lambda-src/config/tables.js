/**
 * DynamoDB table names + domain constants (Day 1 freeze).
 */

require('dotenv').config();

const TABLES = {
  USERS: process.env.DYNAMODB_USERS_TABLE || 'SheetSetu_Users',
  ORGS: process.env.DYNAMODB_ORGS_TABLE || 'SheetSetu_Organisations',
  RESOURCES: process.env.DYNAMODB_RESOURCES_TABLE || 'SheetSetu_Resources',
  REQUESTS: process.env.DYNAMODB_REQUESTS_TABLE || 'SheetSetu_Requests',
  ASSIGNMENTS: process.env.DYNAMODB_ASSIGNMENTS_TABLE || 'SheetSetu_Assignments',
};

/** Request lifecycle statuses (agreed Day 1 — do not rename without telling Member A) */
const REQUEST_STATUS = {
  SUBMITTED: 'submitted',
  MATCHED: 'matched',
  APPROVED: 'approved',
  ASSIGNED: 'assigned',
  IN_TRANSIT: 'in_transit',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
};

/** Assignment / task statuses */
const TASK_STATUS = {
  OPEN: 'open',
  CLAIMED: 'claimed',
  IN_TRANSIT: 'in_transit',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
};

const ROLES = {
  REQUESTER: 'requester',
  NGO: 'ngo',
  VOLUNTEER: 'volunteer',
  ADMIN: 'admin',
};

const ITEM_TYPES = ['blanket', 'jacket', 'sweater', 'winter_kit'];

module.exports = {
  TABLES,
  REQUEST_STATUS,
  TASK_STATUS,
  ROLES,
  ITEM_TYPES,
};
