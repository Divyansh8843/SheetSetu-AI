/**
 * Resource matching: verified orgs only, by stock + distance.
 * Partial matches surface shortage clearly (Day 2).
 */

const { memoryStore } = require('./memoryStore');
const { distanceKm } = require('./geo');

function suggestMatches(request) {
  const verifiedOrgs = memoryStore.listOrgs({ verificationStatus: 'verified' });
  const needed = request.quantity;
  const item = request.item;
  const reqLoc = request.location;

  const centres = [];

  for (const org of verifiedOrgs) {
    const resources = memoryStore.listResources({
      organisationId: org.id,
      type: item,
    });
    const resource = resources[0];
    if (!resource) continue;

    const available = resource.available;
    const canFulfill = Math.min(available, needed);
    const shortage = Math.max(0, needed - available);
    const dist = distanceKm(reqLoc, org.location);

    centres.push({
      organisationId: org.id,
      name: org.name,
      isDemo: !!org.isDemo,
      location: org.location,
      contact: org.contact,
      available,
      canFulfill,
      shortage,
      distanceKm: Number.isFinite(dist) ? Number(dist.toFixed(2)) : null,
      partial: shortage > 0 && available > 0,
      fullMatch: available >= needed,
      reason:
        available >= needed
          ? `Has ${available} ${item}(s); ~${dist.toFixed?.(1) ?? dist} km away`
          : available > 0
            ? `Partial: only ${available}/${needed} ${item}(s); shortage ${shortage}`
            : `No ${item} stock available`,
    });
  }

  // Prefer full matches, then higher canFulfill, then nearer
  centres.sort((a, b) => {
    if (a.fullMatch !== b.fullMatch) return a.fullMatch ? -1 : 1;
    if (b.canFulfill !== a.canFulfill) return b.canFulfill - a.canFulfill;
    return (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999);
  });

  // Exclude zero-stock centres from primary list but keep in response via filter
  const usable = centres.filter((c) => c.available > 0);
  const best = usable[0] || null;
  const overallShortage = best
    ? Math.max(0, needed - best.available)
    : needed;

  return {
    requestId: request.id,
    item,
    quantityNeeded: needed,
    centres: usable,
    bestMatch: best,
    shortage: overallShortage,
    noVerifiedStock: usable.length === 0,
  };
}

module.exports = { suggestMatches };
