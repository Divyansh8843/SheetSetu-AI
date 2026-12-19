/**
 * Optional Amazon Bedrock JSON extraction.
 * Fallback (Day 3 risk plan): if Bedrock is off/unavailable → rule-based parse.
 */

const logger = require('../services/logger');

function bedrockEnabled() {
  return String(process.env.BEDROCK_ENABLED || 'false').toLowerCase() === 'true';
}

function extractJson(text) {
  if (!text) return null;
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = fenced ? fenced[1] : text;
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end < 0) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1));
  } catch {
    return null;
  }
}

/**
 * Ask Bedrock to return structured request fields as JSON.
 * @returns {Promise<object|null>}
 */
async function invokeBedrockParse(message, language) {
  if (!bedrockEnabled()) return null;

  const modelId =
    process.env.BEDROCK_MODEL_ID ||
    'anthropic.claude-3-haiku-20240307-v1:0';
  const region = process.env.AWS_REGION || 'ap-south-1';

  const system = `You extract winter relief requests for SheetSetu AI.
Return ONLY JSON with keys: item, quantity, location, urgency, missing_fields, language.
item must be one of: blanket, jacket, sweater, winter_kit (or null).
quantity is a number or null.
location is { "label": string, "city": string } or null.
urgency is high|medium|low.
missing_fields is an array of missing keys among item,quantity,location.
Never invent stock, verification, or delivery status.
Never reject a request.`;

  const user = `Language hint: ${language || 'auto'}\nMessage: ${message}`;

  try {
    const {
      BedrockRuntimeClient,
      InvokeModelCommand,
    } = require('@aws-sdk/client-bedrock-runtime');

    const client = new BedrockRuntimeClient({ region });

    // Anthropic Messages API on Bedrock
    const payload = {
      anthropic_version: 'bedrock-2023-05-31',
      max_tokens: 512,
      temperature: 0,
      system,
      messages: [{ role: 'user', content: user }],
    };

    const response = await client.send(
      new InvokeModelCommand({
        modelId,
        contentType: 'application/json',
        accept: 'application/json',
        body: Buffer.from(JSON.stringify(payload)),
      })
    );

    const decoded = JSON.parse(Buffer.from(response.body).toString('utf8'));
    const text =
      decoded?.content?.map((c) => c.text).join('\n') ||
      decoded?.completion ||
      '';
    const parsed = extractJson(text);
    if (!parsed) {
      logger.warn('bedrock returned unparseable body; falling back');
      return null;
    }

    return {
      item: parsed.item ?? null,
      quantity: parsed.quantity ?? null,
      location: parsed.location ?? null,
      urgency: parsed.urgency || 'medium',
      language: parsed.language || language || 'en',
      missing_fields: Array.isArray(parsed.missing_fields)
        ? parsed.missing_fields
        : [],
      needs_confirmation: true,
      parser: 'bedrock',
      modelId,
    };
  } catch (err) {
    logger.warn('bedrock invoke failed; falling back to rules', {
      error: err.message,
    });
    return null;
  }
}

module.exports = { bedrockEnabled, invokeBedrockParse };
