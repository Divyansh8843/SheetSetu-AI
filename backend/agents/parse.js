/**
 * Rule-based request parser (always available).
 * Bedrock (optional) sits in front via orchestrator; this is the Day-3 fallback.
 */

const { ITEM_TYPES } = require('../config/tables');

const ITEM_ALIASES = [
  { type: 'blanket', patterns: [/blanket/i, /blankets/i, /कंबल/, /कम्बल/, /kambal/i] },
  { type: 'jacket', patterns: [/jackets?/i, /जैकेट/, /jacket/i] },
  { type: 'sweater', patterns: [/sweaters?/i, /स्वेटर/, /sweater/i] },
  {
    type: 'winter_kit',
    patterns: [/winter\s*kits?/i, /विंटर\s*किट/, /winter\s*kit/i],
  },
];

const URGENCY_HIGH = [
  /urgent/i,
  /high/i,
  /जरूरी/,
  /तुरंत/,
  /bahut thand/i,
  /urgently/i,
];
const URGENCY_LOW = [/low/i, /later/i];

function detectItem(message) {
  for (const alias of ITEM_ALIASES) {
    if (alias.patterns.some((p) => p.test(message))) return alias.type;
  }
  return null;
}

function detectQuantity(message) {
  const latin = message.match(/\b(\d{1,4})\b/);
  if (latin) return Number(latin[1]);

  const dev = message.match(/([०-९]{1,4})/);
  if (dev) {
    const map = {
      '०': 0, '१': 1, '२': 2, '३': 3, '४': 4,
      '५': 5, '६': 6, '७': 7, '८': 8, '९': 9,
    };
    return Number([...dev[1]].map((c) => map[c]).join(''));
  }
  return null;
}

function detectLocation(message) {
  // Explicit denial of location → treat as missing
  if (
    /location\s*nahi/i.test(message) ||
    /लोकेशन\s*नहीं/.test(message) ||
    /no\s+location/i.test(message)
  ) {
    return null;
  }

  const places = [
    { label: 'Thatipur, Gwalior', patterns: [/thatipur/i, /थटीपुर/, /thati?pur/i] },
    { label: 'Lashkar, Gwalior', patterns: [/lashkar/i, /लश्कर/] },
    { label: 'Morar, Gwalior', patterns: [/morar/i, /मुरार/] },
    { label: 'Gwalior Fort area', patterns: [/gwalior\s*fort/i, /fort\s*area/i] },
    { label: 'Gwalior', patterns: [/gwalior/i, /ग्वालियर/] },
  ];
  for (const place of places) {
    if (place.patterns.some((p) => p.test(message))) {
      return { label: place.label, city: 'Gwalior' };
    }
  }
  return null;
}

function detectUrgency(message) {
  if (URGENCY_HIGH.some((p) => p.test(message))) return 'high';
  if (URGENCY_LOW.some((p) => p.test(message))) return 'low';
  return 'medium';
}

function detectLanguage(message) {
  if (/[\u0900-\u097F]/.test(message)) return 'hi';
  if (/\b(chahiye|ko|ke liye|maang|bahut|mein|hai|nahi|di)\b/i.test(message)) {
    return 'hinglish';
  }
  return 'en';
}

function parseRequestMessage(input) {
  const message = (input.message || '').trim();
  const language = input.language || detectLanguage(message);

  const item = detectItem(message);
  const quantity = detectQuantity(message);
  const location = detectLocation(message);
  const urgency = detectUrgency(message);

  const missing_fields = [];
  if (!item) missing_fields.push('item');
  if (quantity == null || Number.isNaN(quantity) || quantity <= 0) {
    missing_fields.push('quantity');
  }
  if (!location) missing_fields.push('location');

  return {
    item: item && ITEM_TYPES.includes(item) ? item : item,
    quantity,
    location,
    urgency,
    language,
    missing_fields,
    raw_message: message,
    needs_confirmation: true,
    parser: 'rule-based-v1',
  };
}

module.exports = { parseRequestMessage };
