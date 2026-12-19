/**
 * Local Express API for Member A (port 4000).
 * Day 1–4 Member B contract: agent, reservation, claim, notifications, admin.
 *
 *   cd backend && npm install && npm run dev
 */

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const { dispatch } = require('./lambdas/router');
const logger = require('./services/logger');

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.use(async (req, res) => {
  const event = {
    httpMethod: req.method,
    path: req.path,
    body: req.body,
    queryStringParameters: req.query,
    pathParameters: req.params,
    headers: req.headers,
  };

  try {
    const result = await dispatch(event);
    res.status(result.statusCode || 200).json(result.body);
  } catch (err) {
    logger.error('unhandled', { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'INTERNAL_ERROR', message: err.message });
  }
});

app.listen(PORT, () => {
  console.log('');
  console.log('  SheetSetu AI API (Member B — Days 1–4)');
  console.log(`  Listening on http://localhost:${PORT}`);
  console.log('  Store: in-memory seed (USE_MEMORY_STORE)');
  console.log('');
  console.log('  Member A: NEXT_PUBLIC_API_BASE_URL=http://localhost:' + PORT);
  console.log('');
});
