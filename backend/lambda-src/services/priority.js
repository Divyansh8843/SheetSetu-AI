/**
 * Priority is a suggestion with a reason shown.
 * AI / agent never rejects a request or decides who "deserves" help.
 */

const URGENCY_WEIGHT = { high: 40, medium: 20, low: 5 };

function scorePriority(request = {}) {
  const urgency = (request.urgency || 'medium').toLowerCase();
  const people = Number(request.peopleAffected || request.quantity || 0);
  const createdAt = request.createdAt ? new Date(request.createdAt).getTime() : Date.now();
  const waitHours = Math.max(0, (Date.now() - createdAt) / (1000 * 60 * 60));
  const coldWaveBoost = request.coldWaveAlert ? 25 : 0;

  const reasons = [];
  let score = 0;

  const u = URGENCY_WEIGHT[urgency] ?? URGENCY_WEIGHT.medium;
  score += u;
  reasons.push(`Urgency=${urgency} (+${u})`);

  const peoplePts = Math.min(30, Math.floor(people / 2));
  score += peoplePts;
  reasons.push(`People affected≈${people} (+${peoplePts})`);

  const waitPts = Math.min(20, Math.floor(waitHours * 2));
  score += waitPts;
  if (waitPts > 0) reasons.push(`Waiting ~${waitHours.toFixed(1)}h (+${waitPts})`);

  if (coldWaveBoost) {
    score += coldWaveBoost;
    reasons.push(`Cold-wave alert (+${coldWaveBoost})`);
  }

  let band = 'medium';
  if (score >= 70) band = 'high';
  else if (score < 35) band = 'low';

  return {
    score,
    band,
    reason: reasons.join('; '),
    suggestionOnly: true,
    note: 'Priority is a suggestion only. The assistant never rejects a request.',
  };
}

module.exports = { scorePriority };
