/**
 * AWS Lambda entrypoint for API Gateway (HTTP API or REST).
 */

const { dispatch } = require('./router');
const logger = require('../services/logger');

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Content-Type': 'application/json',
  };
}

exports.handler = async (event) => {
  const method = event.requestContext?.http?.method || event.httpMethod || 'GET';

  if (method === 'OPTIONS') {
    return { statusCode: 204, headers: corsHeaders(), body: '' };
  }

  const normalized = {
    httpMethod: method,
    path: event.rawPath || event.path || '/',
    body: event.body,
    queryStringParameters: event.queryStringParameters || {},
    pathParameters: event.pathParameters || {},
    headers: event.headers || {},
  };

  if (event.isBase64Encoded && typeof normalized.body === 'string') {
    normalized.body = Buffer.from(normalized.body, 'base64').toString('utf8');
  }

  try {
    const result = await dispatch(normalized);
    return {
      statusCode: result.statusCode || 200,
      headers: corsHeaders(),
      body: JSON.stringify(result.body ?? {}),
    };
  } catch (err) {
    logger.error('lambda.unhandled', { error: err.message });
    return {
      statusCode: 500,
      headers: corsHeaders(),
      body: JSON.stringify({ error: 'INTERNAL_ERROR', message: err.message }),
    };
  }
};
