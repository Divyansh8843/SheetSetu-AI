import type { ExtractedDraft, ItemType, NgoOrganisation, UrgencyLevel } from './types';
import { ITEM_LABELS } from './i18n';

const ITEM_PATTERNS: Array<{ item: ItemType; regex: RegExp }> = [
  {
    item: 'winter_kits',
    regex: /\b(winter\s*kits?|relief\s*kits?|kits?|किट|विंटर\s*किट|राहत\s*किट)\b/i,
  },
  {
    item: 'blankets',
    regex: /\b(blankets?|kambal|kammal|razai|कंबल|रजाई|चादर)\b/i,
  },
  {
    item: 'jackets',
    regex: /\b(jackets?|coats?|jacket|जैकेट|कोट)\b/i,
  },
  {
    item: 'sweaters',
    regex: /\b(sweaters?|pullovers?|cardigans?|woolens?|woollens?|स्वेटर|ऊनी)\b/i,
  },
];

const URGENCY_PATTERNS: Array<{ urgency: UrgencyLevel; regex: RegExp }> = [
  {
    urgency: 'CRITICAL',
    regex:
      /\b(urgent|urgently|emergency|critical|immediately|tonight|freezing|bahut\s*thand|jaldi|turant|abhi)\b|अति\s*आवश्यक|तुरंत|बहुत\s*ठंड|आज\s*रात|जल्दी/i,
  },
  {
    urgency: 'HIGH',
    regex: /\b(high|soon|fast|today|aaj|tezi)\b|आज|शीघ्र|उच्च/i,
  },
  {
    urgency: 'MEDIUM',
    regex: /\b(medium|normal|tomorrow|kal|moderate)\b|कल|मध्यम|सामान्य/i,
  },
  {
    urgency: 'LOW',
    regex: /\b(low|later|week|flexible)\b|कम|बाद\s*में/i,
  },
];

const KNOWN_GWALIOR_AREAS = [
  'Gwalior shelter',
  'Gwalior Railway Station',
  'Lashkar',
  'Morar',
  'Padav',
  'Hazira',
  'Phool Bagh',
  'Kampoo',
  'Thatipur',
  'Maharaj Bada',
  'Bahodapur',
  'City Centre',
  'DD Nagar',
  'ग्वालियर रेलवे स्टेशन',
  'लश्कर',
  'मुरार',
  'पड़ाव',
  'हजीरा',
  'फूल बाग',
];

function extractLocation(text: string): string | undefined {
  // Check explicit prepositions in English & Hinglish/Hindi
  const prepMatch = text.match(
    /(?:at|in|near|for|to)\s+([A-Za-z0-9\u0900-\u097F\s,'-]{3,42}?)(?:\s+(?:ke\s+liye|me|mein|par|urgent|urgently|today|tonight)\b|[.!?]|$)/i
  );
  if (prepMatch && prepMatch[1]) {
    const candidate = prepMatch[1]
      .replace(/\b(need|want|chahiye|blankets?|kambal|jackets?|sweaters?|kits?)\b/gi, '')
      .trim();
    if (candidate.length >= 3) {
      return candidate;
    }
  }

  const hinglishMatch = text.match(
    /([A-Za-z0-9\u0900-\u097F\s,'-]{3,38}?)\s+(?:ke\s+liye|shelter\s+ke\s+liye|camp\s+ke\s+liye|mein|me|par)\b/i
  );
  if (hinglishMatch && hinglishMatch[1]) {
    const cleaned = hinglishMatch[1]
      .replace(
        /^(?:hume|humko|mujhe|please|need|want|we\s+need|\d+)\s*/i,
        ''
      )
      .replace(/\b\d+\b/g, '')
      .replace(/\b(blankets?|kambal|jackets?|sweaters?|winter\s*kits?|chahiye|chahie)\b/gi, '')
      .trim();
    if (cleaned.length >= 3) {
      return cleaned;
    }
  }

  for (const area of KNOWN_GWALIOR_AREAS) {
    if (text.toLowerCase().includes(area.toLowerCase())) {
      return area;
    }
  }

  // Fallback if the user typed a short standalone location answer (when asked for location)
  const wordCount = text.trim().split(/\s+/).length;
  const hasItemWord = ITEM_PATTERNS.some((p) => p.regex.test(text));
  const hasNumber = /\d+/.test(text);
  const hasUrgencyWord = URGENCY_PATTERNS.some((u) => u.regex.test(text));
  if (wordCount >= 1 && wordCount <= 5 && !hasItemWord && !hasNumber && !hasUrgencyWord) {
    return text.trim();
  }

  return undefined;
}

export function extractFieldsFromMessage(
  text: string,
  previous: ExtractedDraft
): ExtractedDraft {
  const next: ExtractedDraft = { ...previous };

  // Extract item
  for (const pattern of ITEM_PATTERNS) {
    if (pattern.regex.test(text)) {
      next.item = pattern.item;
      break;
    }
  }

  // Extract quantity (avoid grabbing 112 emergency number or street wards unless standalone)
  const qtyMatch =
    text.match(/(\d{1,4})\s*(?:blankets?|kambal|kammal|jackets?|sweaters?|winter\s*kits?|kits?|pcs|pieces|कंबल|जैकेट|स्वेटर|किट)?/i);
  if (qtyMatch && qtyMatch[1]) {
    const parsed = parseInt(qtyMatch[1], 10);
    if (parsed > 0 && parsed <= 1000) {
      next.quantity = parsed;
    }
  }

  // Extract location
  const loc = extractLocation(text);
  if (loc) {
    next.location = loc;
  }

  // Extract urgency
  for (const pattern of URGENCY_PATTERNS) {
    if (pattern.regex.test(text)) {
      next.urgency = pattern.urgency;
      break;
    }
  }

  return next;
}

export function detectBestNgoMatch(
  draft: Required<ExtractedDraft>,
  ngos: NgoOrganisation[],
  excludedNgoIds: string[] = []
): { ngo: NgoOrganisation; reason: string; hasShortage: boolean; available: number } {
  const eligible = ngos.filter((ngo) => !excludedNgoIds.includes(ngo.id));
  const pool = eligible.length > 0 ? eligible : ngos;

  // Rank by: enough stock first, then closest distance; otherwise highest stock closest
  const scored = pool.map((ngo) => {
    const available = ngo.inventory[draft.item].available;
    const coversAll = available >= draft.quantity;
    return { ngo, available, coversAll };
  });

  scored.sort((a, b) => {
    if (a.coversAll !== b.coversAll) return a.coversAll ? -1 : 1;
    if (a.coversAll && b.coversAll) return a.ngo.distanceKm - b.ngo.distanceKm;
    // Both short: prioritize higher available, then closer
    if (b.available !== a.available) return b.available - a.available;
    return a.ngo.distanceKm - b.ngo.distanceKm;
  });

  const best = scored[0];
  const itemWord = ITEM_LABELS.en[draft.item].toLowerCase();
  const reason = best.coversAll
    ? `Chosen because it has ${best.available} ${itemWord} in stock, ${best.ngo.distanceKm} km away`
    : `Closest centre (${best.ngo.distanceKm} km away) with ${best.available} ${itemWord} available (${draft.quantity - best.available} short)`;

  return {
    ngo: best.ngo,
    reason,
    hasShortage: !best.coversAll,
    available: best.available,
  };
}
