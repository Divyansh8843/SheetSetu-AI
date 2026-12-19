/**
 * AWS SDK clients. Local Day 1–2 defaults to in-memory store
 * (USE_MEMORY_STORE=true) so Member A is never blocked.
 */

const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient } = require('@aws-sdk/lib-dynamodb');

const region = process.env.AWS_REGION || 'ap-south-1';
const useMemory = String(process.env.USE_MEMORY_STORE || 'true').toLowerCase() !== 'false';

let docClient = null;

function getDocClient() {
  if (useMemory) return null;
  if (!docClient) {
    const client = new DynamoDBClient({ region });
    docClient = DynamoDBDocumentClient.from(client, {
      marshallOptions: { removeUndefinedValues: true },
    });
  }
  return docClient;
}

module.exports = {
  region,
  useMemory,
  getDocClient,
};
