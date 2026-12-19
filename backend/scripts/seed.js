/**
 * Load demo seed into DynamoDB (or print memory seed summary).
 *
 * Local (memory): just confirms seed.json
 * AWS: USE_MEMORY_STORE=false node scripts/seed.js
 */

require('dotenv').config();

const seed = require('../data/seed.json');
const { useMemory, getDocClient } = require('../config/aws');
const { TABLES } = require('../config/tables');
const { PutCommand } = require('@aws-sdk/lib-dynamodb');

async function seedDynamo() {
  const doc = getDocClient();
  if (!doc) throw new Error('DynamoDB client unavailable');

  const batches = [
    [TABLES.USERS, seed.users],
    [TABLES.ORGS, seed.organisations],
    [TABLES.RESOURCES, seed.resources],
    [TABLES.REQUESTS, seed.requests],
    [TABLES.ASSIGNMENTS, seed.assignments || []],
  ];

  for (const [table, items] of batches) {
    for (const item of items) {
      await doc.send(new PutCommand({ TableName: table, Item: item }));
    }
    console.log(`  seeded ${items.length} → ${table}`);
  }
}

async function main() {
  console.log('SheetSetu seed');
  console.log(`  NGOs: ${seed.organisations.length} (demo labelled)`);
  console.log(`  Resources: ${seed.resources.length}`);
  console.log(`  Sample requests: ${seed.requests.length}`);
  console.log(`  Hindi/Hinglish test messages: ${seed.hindiTestMessages.length}`);

  if (useMemory) {
    console.log('  Mode: memory store (local-server.js loads seed automatically)');
    console.log('  Set USE_MEMORY_STORE=false to write to DynamoDB.');
    return;
  }

  await seedDynamo();
  console.log('DynamoDB seed complete.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
