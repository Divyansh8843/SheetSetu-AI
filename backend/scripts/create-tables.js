/**
 * Day 1: Create DynamoDB tables in AWS (run when credentials are configured).
 *
 *   USE_MEMORY_STORE=false node scripts/create-tables.js
 */

require('dotenv').config();

const {
  DynamoDBClient,
  CreateTableCommand,
  DescribeTableCommand,
} = require('@aws-sdk/client-dynamodb');
const { TABLES } = require('../config/tables');

const region = process.env.AWS_REGION || 'ap-south-1';
const client = new DynamoDBClient({ region });

const DEFINITIONS = [
  {
    TableName: TABLES.USERS,
    KeySchema: [{ AttributeName: 'id', KeyType: 'HASH' }],
    AttributeDefinitions: [{ AttributeName: 'id', AttributeType: 'S' }],
  },
  {
    TableName: TABLES.ORGS,
    KeySchema: [{ AttributeName: 'id', KeyType: 'HASH' }],
    AttributeDefinitions: [{ AttributeName: 'id', AttributeType: 'S' }],
  },
  {
    TableName: TABLES.RESOURCES,
    KeySchema: [{ AttributeName: 'id', KeyType: 'HASH' }],
    AttributeDefinitions: [
      { AttributeName: 'id', AttributeType: 'S' },
      { AttributeName: 'organisationId', AttributeType: 'S' },
    ],
    GlobalSecondaryIndexes: [
      {
        IndexName: 'organisationId-index',
        KeySchema: [{ AttributeName: 'organisationId', KeyType: 'HASH' }],
        Projection: { ProjectionType: 'ALL' },
      },
    ],
  },
  {
    TableName: TABLES.REQUESTS,
    KeySchema: [{ AttributeName: 'id', KeyType: 'HASH' }],
    AttributeDefinitions: [
      { AttributeName: 'id', AttributeType: 'S' },
      { AttributeName: 'status', AttributeType: 'S' },
    ],
    GlobalSecondaryIndexes: [
      {
        IndexName: 'status-index',
        KeySchema: [{ AttributeName: 'status', KeyType: 'HASH' }],
        Projection: { ProjectionType: 'ALL' },
      },
    ],
  },
  {
    TableName: TABLES.ASSIGNMENTS,
    KeySchema: [{ AttributeName: 'id', KeyType: 'HASH' }],
    AttributeDefinitions: [
      { AttributeName: 'id', AttributeType: 'S' },
      { AttributeName: 'requestId', AttributeType: 'S' },
    ],
    GlobalSecondaryIndexes: [
      {
        IndexName: 'requestId-index',
        KeySchema: [{ AttributeName: 'requestId', KeyType: 'HASH' }],
        Projection: { ProjectionType: 'ALL' },
      },
    ],
  },
];

async function tableExists(name) {
  try {
    await client.send(new DescribeTableCommand({ TableName: name }));
    return true;
  } catch (err) {
    if (err.name === 'ResourceNotFoundException') return false;
    throw err;
  }
}

async function main() {
  console.log(`Creating SheetSetu tables in ${region}...`);
  for (const def of DEFINITIONS) {
    const exists = await tableExists(def.TableName);
    if (exists) {
      console.log(`  skip  ${def.TableName} (exists)`);
      continue;
    }
    await client.send(
      new CreateTableCommand({
        ...def,
        BillingMode: 'PAY_PER_REQUEST',
      })
    );
    console.log(`  create ${def.TableName}`);
  }
  console.log('Done. Wait until tables are ACTIVE, then run: npm run seed');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
