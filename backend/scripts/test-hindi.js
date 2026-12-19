/**
 * Day 3 — Hindi/Hinglish parse report for the 10 seed messages.
 * Record correct extractions for the write-up.
 *
 *   npm run test:hindi
 */

const seed = require('../data/seed.json');
const { parseRequestMessage } = require('../agents/parse');

function expectedHints(message) {
  // Soft expectations for the write-up (not strict unit tests)
  const hints = { shouldAskLocation: false, expectItem: null, expectQty: null };
  if (/location nahi|लोकेशन नहीं|no location/i.test(message)) {
    hints.shouldAskLocation = true;
  }
  if (/कंबल|blanket|kambal/i.test(message)) hints.expectItem = 'blanket';
  if (/जैकेट|jacket/i.test(message)) hints.expectItem = 'jacket';
  if (/sweater|स्वेटर/i.test(message)) hints.expectItem = 'sweater';
  if (/winter\s*kit|kit/i.test(message) && !/blanket|jacket|sweater/i.test(message)) {
    hints.expectItem = 'winter_kit';
  }
  const m = message.match(/\b(\d{1,4})\b/);
  if (m) hints.expectQty = Number(m[1]);
  // "मुझे जैकेट चाहिए" — item only
  if (/मुझे जैकेट चाहिए/.test(message)) {
    hints.expectItem = 'jacket';
    hints.expectQty = null;
  }
  return hints;
}

function isCorrect(draft, hints, message) {
  const issues = [];

  if (hints.shouldAskLocation) {
    if (!draft.missing_fields.includes('location')) {
      issues.push('should ask for location');
    }
  }

  if (hints.expectItem && draft.item !== hints.expectItem) {
    issues.push(`item want ${hints.expectItem} got ${draft.item}`);
  }

  if (hints.expectQty != null && draft.quantity !== hints.expectQty) {
    issues.push(`qty want ${hints.expectQty} got ${draft.quantity}`);
  }

  // If message clearly has a place name, location should be filled
  if (
    !hints.shouldAskLocation &&
    /thatipur|lashkar|morar|gwalior|थटीपुर|लश्कर|मुरार|ग्वालियर/i.test(message)
  ) {
    if (!draft.location) issues.push('missed location');
  }

  // Incomplete jacket-only message should ask quantity + location
  if (/मुझे जैकेट चाहिए/.test(message)) {
    if (!draft.missing_fields.includes('quantity')) issues.push('should ask quantity');
    if (!draft.missing_fields.includes('location')) issues.push('should ask location');
  }

  return { ok: issues.length === 0, issues };
}

function main() {
  const rows = [];
  let correct = 0;

  seed.hindiTestMessages.forEach((message, i) => {
    const draft = parseRequestMessage({ message });
    const hints = expectedHints(message);
    const result = isCorrect(draft, hints, message);
    if (result.ok) correct += 1;
    rows.push({
      n: i + 1,
      message,
      item: draft.item,
      quantity: draft.quantity,
      location: draft.location?.label || null,
      urgency: draft.urgency,
      missing_fields: draft.missing_fields,
      ok: result.ok,
      issues: result.issues,
    });
  });

  console.log('\nHindi/Hinglish parse report (Day 3)\n');
  for (const row of rows) {
    const mark = row.ok ? 'OK' : 'XX';
    console.log(
      `${String(row.n).padStart(2)}. [${mark}] ${row.message}`
    );
    console.log(
      `     → item=${row.item} qty=${row.quantity} loc=${row.location} missing=[${row.missing_fields.join(',')}]`
    );
    if (!row.ok) console.log(`     issues: ${row.issues.join('; ')}`);
  }

  const total = rows.length;
  console.log(`\nScore: ${correct}/${total} correct extractions`);
  console.log('(Record this number in the hackathon write-up.)\n');

  // Write machine-readable report for docs
  const fs = require('fs');
  const path = require('path');
  const outPath = path.join(__dirname, '../data/hindi-parse-report.json');
  fs.writeFileSync(
    outPath,
    JSON.stringify({ correct, total, scoredAt: new Date().toISOString(), rows }, null, 2)
  );
  console.log(`Wrote ${outPath}`);

  // Soft exit — incomplete messages that correctly ask for fields still count as OK
  process.exit(correct >= Math.ceil(total * 0.7) ? 0 : 1);
}

main();
