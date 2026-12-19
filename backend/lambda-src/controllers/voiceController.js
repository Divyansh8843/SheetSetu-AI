/**
 * Voice stubs (optional Day 3 / roadmap).
 * Real Transcribe + Polly wiring is deferred unless credentials & time allow.
 * Contract kept so Member A can show the voice toggle without blocking.
 */

const { parseMessage } = require('../agents/orchestrator');
const { ok, fail, parseBody } = require('../services/http');

/**
 * POST /voice/transcribe
 * Body: { audioBase64?, textFallback, language? }
 * Without AWS audio pipeline, accepts textFallback (demo) after "transcription".
 */
async function transcribe(eventOrReq) {
  const body = parseBody(eventOrReq);

  if (body.audioBase64 && process.env.TRANSCRIBE_ENABLED === 'true') {
    // Placeholder for Amazon Transcribe streaming / start job
    return fail(501, 'TRANSCRIBE_NOT_WIRED', {
      message: 'Set textFallback for demo; full Transcribe is roadmap.',
    });
  }

  const text = body.textFallback || body.transcript;
  if (!text) {
    return fail(400, 'TEXT_REQUIRED', {
      message: 'Provide textFallback for local demo, or enable Transcribe later.',
    });
  }

  // Audio deleted after transcription — we never store audioBase64
  const draft = await parseMessage({
    message: text,
    language: body.language || 'hi',
  });

  return ok({
    transcript: text,
    language: draft.language,
    draft,
    audioRetained: false,
    note: 'Audio is deleted after transcription (privacy).',
  });
}

/**
 * POST /voice/speak
 * Body: { text, language? } → returns Polly stub / plain text echo
 */
function speak(eventOrReq) {
  const body = parseBody(eventOrReq);
  if (!body.text) return fail(400, 'TEXT_REQUIRED');

  if (process.env.POLLY_ENABLED === 'true') {
    return fail(501, 'POLLY_NOT_WIRED', {
      message: 'Amazon Polly synthesis not enabled in this build.',
    });
  }

  return ok({
    text: body.text,
    language: body.language || 'hi',
    audioUrl: null,
    mode: 'text-only-stub',
    note: 'Enable POLLY_ENABLED + AWS Polly for audio replies.',
  });
}

module.exports = { transcribe, speak };
