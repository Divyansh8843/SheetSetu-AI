/**
 * Active store facade.
 * Local Day 1–4 default: memory. Production: DynamoDB when USE_MEMORY_STORE=false.
 *
 * Controllers stay sync-friendly for memory; async Dynamo methods are wrapped
 * where needed. For the hackathon local path, always use memoryStore.
 */

const { useMemory } = require('../config/aws');
const { memoryStore } = require('./memoryStore');
const { dynamoStore } = require('./dynamoStore');

const store = useMemory ? memoryStore : dynamoStore;

module.exports = { store, useMemory, memoryStore, dynamoStore };
