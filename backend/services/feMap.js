/**
 * Map between frontend API_CONTRACT (UPPER/plural) and internal store (lower/singular).
 */

const ITEM_TO_INTERNAL = {
  blankets: 'blanket',
  jackets: 'jacket',
  sweaters: 'sweater',
  winter_kits: 'winter_kit',
};

const ITEM_TO_FE = {
  blanket: 'blankets',
  jacket: 'jackets',
  sweater: 'sweaters',
  winter_kit: 'winter_kits',
};

const STATUS_TO_INTERNAL = {
  SUBMITTED: 'submitted',
  MATCHED: 'matched',
  APPROVED: 'approved',
  ASSIGNED: 'assigned',
  IN_TRANSIT: 'in_transit',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
};

const STATUS_TO_FE = Object.fromEntries(
  Object.entries(STATUS_TO_INTERNAL).map(([fe, be]) => [be, fe])
);

const URGENCY_TO_INTERNAL = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'high',
};

const URGENCY_TO_FE = {
  low: 'LOW',
  medium: 'MEDIUM',
  high: 'HIGH',
};

function toInternalItem(item) {
  if (!item) return null;
  return ITEM_TO_INTERNAL[item] || item;
}

function toFeItem(item) {
  if (!item) return null;
  return ITEM_TO_FE[item] || item;
}

function toInternalStatus(status) {
  if (!status) return status;
  return STATUS_TO_INTERNAL[status] || String(status).toLowerCase();
}

function toFeStatus(status) {
  if (!status) return status;
  return STATUS_TO_FE[status] || String(status).toUpperCase();
}

function toInternalUrgency(urgency) {
  if (!urgency) return 'medium';
  return URGENCY_TO_INTERNAL[urgency] || String(urgency).toLowerCase();
}

function toFeUrgency(urgency) {
  if (!urgency) return 'MEDIUM';
  return URGENCY_TO_FE[urgency] || String(urgency).toUpperCase();
}

function locationLabel(location) {
  if (!location) return '';
  if (typeof location === 'string') return location;
  return location.label || location.city || '';
}

function timeLabel(iso) {
  try {
    return new Date(iso || Date.now()).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Now';
  }
}

function appendTimeline(request, status, note) {
  const timeline = Array.isArray(request.timeline) ? [...request.timeline] : [];
  timeline.push({
    status: toFeStatus(status),
    timestamp: timeLabel(new Date().toISOString()),
    note,
  });
  return timeline;
}

function toFeRequest(request, org = null) {
  if (!request) return null;
  const status = toFeStatus(request.status);
  return {
    id: request.id,
    requesterName: request.requesterName || 'Shelter Coordinator',
    rawInput: request.rawInput,
    item: toFeItem(request.item),
    quantity: request.quantity,
    reservedQuantity: request.reservedQuantity || 0,
    location: locationLabel(request.location),
    urgency: toFeUrgency(request.urgency),
    status,
    suggestedNgoId: request.matchedOrgId || request.approvedOrgId || request.suggestedNgoId || '',
    declinedNgoIds: request.declinedNgoIds || [],
    declineReason: request.declineReason,
    aiReason: request.matchReason || request.aiReason || 'Matched by stock and distance',
    distanceKm: request.distanceKm ?? org?.location?.distanceKm ?? 0,
    volunteerName: request.volunteerName || request.assignedVolunteerId || undefined,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt || request.createdAt,
    timeline: request.timeline || [
      {
        status: 'SUBMITTED',
        timestamp: timeLabel(request.createdAt),
        note: 'Request logged via SheetSetu',
      },
    ],
  };
}

function toFeOrg(org, resources = []) {
  const inventory = {
    blankets: { available: 0, reserved: 0, distributed: 0, capacity: 0 },
    jackets: { available: 0, reserved: 0, distributed: 0, capacity: 0 },
    sweaters: { available: 0, reserved: 0, distributed: 0, capacity: 0 },
    winter_kits: { available: 0, reserved: 0, distributed: 0, capacity: 0 },
  };

  for (const r of resources) {
    const key = toFeItem(r.type);
    if (!inventory[key]) continue;
    inventory[key] = {
      available: r.available || 0,
      reserved: r.reserved || 0,
      distributed: r.distributed || 0,
      capacity:
        (r.available || 0) + (r.reserved || 0) + (r.distributed || 0) + 50,
    };
  }

  return {
    id: org.id,
    name: org.name,
    area: org.location?.label || org.location?.city || 'Gwalior',
    distanceKm: org.distanceKm ?? 3,
    isDemoData: true,
    inventory,
  };
}

module.exports = {
  toInternalItem,
  toFeItem,
  toInternalStatus,
  toFeStatus,
  toInternalUrgency,
  toFeUrgency,
  locationLabel,
  appendTimeline,
  toFeRequest,
  toFeOrg,
  ITEM_TO_INTERNAL,
};
