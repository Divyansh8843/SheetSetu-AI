import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type {
  CreateRequestInput,
  ItemType,
  Language,
  MatchSuggestion,
  NgoOrganisation,
  ReliefRequest,
  RequestStatus,
  StockEntry,
  ToastMessage,
  UserRole,
} from './types';
import { detectBestNgoMatch } from './nlpExtractor';
import * as liveApi from './api';
import { ApiError } from './api';

const USE_LIVE_API = import.meta.env.VITE_USE_MOCK !== 'true';

const INITIAL_NGOS: NgoOrganisation[] = [
  {
    id: 'ngo-gwalior-relief',
    name: 'Gwalior Relief Trust',
    area: 'City Centre, Gwalior',
    distanceKm: 4.0,
    isDemoData: true,
    inventory: {
      blankets: { available: 100, reserved: 0, distributed: 145, capacity: 260 },
      jackets: { available: 50, reserved: 25, distributed: 64, capacity: 150 },
      sweaters: { available: 30, reserved: 30, distributed: 48, capacity: 120 },
      winter_kits: { available: 20, reserved: 20, distributed: 32, capacity: 80 },
    },
  },
  {
    id: 'ngo-shelter-aid',
    name: 'Shelter Aid Society',
    area: 'Lashkar, Gwalior',
    distanceKm: 2.5,
    isDemoData: true,
    inventory: {
      blankets: { available: 30, reserved: 0, distributed: 82, capacity: 120 },
      jackets: { available: 20, reserved: 0, distributed: 41, capacity: 80 },
      sweaters: { available: 0, reserved: 0, distributed: 18, capacity: 50 },
      winter_kits: { available: 0, reserved: 0, distributed: 12, capacity: 40 },
    },
  },
  {
    id: 'ngo-city-warmth',
    name: 'City Warmth Foundation',
    area: 'Padav, Gwalior',
    distanceKm: 3.1,
    isDemoData: true,
    inventory: {
      blankets: { available: 60, reserved: 40, distributed: 95, capacity: 200 },
      jackets: { available: 0, reserved: 0, distributed: 24, capacity: 60 },
      sweaters: { available: 15, reserved: 0, distributed: 29, capacity: 70 },
      winter_kits: { available: 0, reserved: 0, distributed: 10, capacity: 40 },
    },
  },
];

const INITIAL_REQUESTS: ReliefRequest[] = [
  {
    id: 'REQ-101',
    requesterName: 'Ramesh Sharma',
    rawInput: 'Hume 40 kambal chahiye Gwalior shelter ke liye',
    item: 'blankets',
    quantity: 40,
    reservedQuantity: 0,
    location: 'Gwalior Railway Station Shelter',
    urgency: 'CRITICAL',
    status: 'MATCHED',
    suggestedNgoId: 'ngo-gwalior-relief',
    aiReason: 'Chosen because it has 100 blankets in stock, 4 km away',
    distanceKm: 4.0,
    createdAt: '2026-12-18T02:15:00Z',
    updatedAt: '2026-12-18T02:16:00Z',
    timeline: [
      { status: 'SUBMITTED', timestamp: '07:45 AM', note: 'Request logged via SheetSetu chat' },
      { status: 'MATCHED', timestamp: '07:46 AM', note: 'Suggested Gwalior Relief Trust (100 blankets, 4 km)' },
    ],
  },
  {
    id: 'REQ-102',
    requesterName: 'Meena Rajput',
    rawInput: '40 blankets needed tonight at Lashkar Bus Stand camp',
    item: 'blankets',
    quantity: 40,
    reservedQuantity: 0,
    location: 'Lashkar Bus Stand Night Camp',
    urgency: 'HIGH',
    status: 'MATCHED',
    suggestedNgoId: 'ngo-shelter-aid',
    aiReason: 'Closest centre at 2.5 km away, but only 30 blankets are available (shortage of 10)',
    distanceKm: 2.5,
    createdAt: '2026-12-18T02:40:00Z',
    updatedAt: '2026-12-18T02:41:00Z',
    timeline: [
      { status: 'SUBMITTED', timestamp: '08:10 AM', note: 'Submitted from Lashkar Bus Stand' },
      { status: 'MATCHED', timestamp: '08:11 AM', note: 'Matched to Shelter Aid Society (shortage flagged)' },
    ],
  },
  {
    id: 'REQ-103',
    requesterName: 'Sunita Tiwari',
    item: 'jackets',
    quantity: 25,
    reservedQuantity: 25,
    location: 'Morar Old Age Home',
    urgency: 'HIGH',
    status: 'APPROVED',
    suggestedNgoId: 'ngo-gwalior-relief',
    aiReason: 'Chosen because it has 50+ jackets in stock, 4 km away',
    distanceKm: 4.0,
    createdAt: '2026-12-18T01:20:00Z',
    updatedAt: '2026-12-18T01:50:00Z',
    timeline: [
      { status: 'SUBMITTED', timestamp: '06:50 AM', note: 'Submitted by Morar shelter coordinator' },
      { status: 'MATCHED', timestamp: '06:51 AM', note: 'Matched to Gwalior Relief Trust' },
      { status: 'APPROVED', timestamp: '07:20 AM', note: '25 jackets reserved by NGO coordinator' },
    ],
  },
  {
    id: 'REQ-104',
    requesterName: 'Deepak Kushwah',
    rawInput: 'Padav slum cluster me 40 kambal turant chahiye',
    item: 'blankets',
    quantity: 40,
    reservedQuantity: 40,
    location: 'Padav Slum Cluster B',
    urgency: 'CRITICAL',
    status: 'IN_TRANSIT',
    suggestedNgoId: 'ngo-city-warmth',
    aiReason: 'Chosen because it had 100 blankets in stock, 3.1 km away',
    distanceKm: 3.1,
    volunteerName: 'You (Volunteer)',
    createdAt: '2026-12-18T00:45:00Z',
    updatedAt: '2026-12-18T03:10:00Z',
    timeline: [
      { status: 'SUBMITTED', timestamp: '06:15 AM', note: 'Urgent cold-wave request submitted' },
      { status: 'MATCHED', timestamp: '06:16 AM', note: 'Matched to City Warmth Foundation (3.1 km)' },
      { status: 'APPROVED', timestamp: '06:30 AM', note: '40 blankets reserved at Padav hub' },
      { status: 'ASSIGNED', timestamp: '07:05 AM', note: 'Claimed by volunteer for delivery' },
      { status: 'IN_TRANSIT', timestamp: '08:40 AM', note: 'Picked up from City Warmth Foundation' },
    ],
  },
  {
    id: 'REQ-105',
    requesterName: 'Harish Jatav',
    item: 'winter_kits',
    quantity: 20,
    reservedQuantity: 20,
    location: 'Hazira Workers Colony',
    urgency: 'HIGH',
    status: 'APPROVED',
    suggestedNgoId: 'ngo-gwalior-relief',
    aiReason: 'Chosen because it has 20 winter kits in stock, 4 km away',
    distanceKm: 4.0,
    createdAt: '2026-12-18T01:05:00Z',
    updatedAt: '2026-12-18T01:40:00Z',
    timeline: [
      { status: 'SUBMITTED', timestamp: '06:35 AM', note: 'Request logged for Hazira workers' },
      { status: 'MATCHED', timestamp: '06:36 AM', note: 'Matched to Gwalior Relief Trust' },
      { status: 'APPROVED', timestamp: '07:10 AM', note: '20 winter kits approved & packed' },
    ],
  },
  {
    id: 'REQ-106',
    requesterName: 'Kavita Tomar',
    item: 'sweaters',
    quantity: 30,
    reservedQuantity: 30,
    location: 'Phool Bagh Night Shelter',
    urgency: 'MEDIUM',
    status: 'ASSIGNED',
    suggestedNgoId: 'ngo-gwalior-relief',
    aiReason: 'Chosen because it holds 30 sweaters in stock, 4 km away',
    distanceKm: 4.0,
    volunteerName: 'You (Volunteer)',
    createdAt: '2026-12-18T00:20:00Z',
    updatedAt: '2026-12-18T02:05:00Z',
    timeline: [
      { status: 'SUBMITTED', timestamp: '05:50 AM', note: 'Request submitted for Phool Bagh shelter' },
      { status: 'MATCHED', timestamp: '05:51 AM', note: 'Matched to Gwalior Relief Trust' },
      { status: 'APPROVED', timestamp: '06:25 AM', note: '30 sweaters reserved for pickup' },
      { status: 'ASSIGNED', timestamp: '07:35 AM', note: 'Claimed in My Tasks for pickup' },
    ],
  },
  {
    id: 'REQ-107',
    requesterName: 'Anil Bhadoria',
    item: 'sweaters',
    quantity: 25,
    reservedQuantity: 0,
    location: 'Kampoo Ward 14 Open Shelter',
    urgency: 'HIGH',
    status: 'MATCHED',
    suggestedNgoId: 'ngo-city-warmth',
    aiReason: 'Suggested because it is 3.1 km away with 15 sweaters available (10 short)',
    distanceKm: 3.1,
    createdAt: '2026-12-18T03:00:00Z',
    updatedAt: '2026-12-18T03:01:00Z',
    timeline: [
      { status: 'SUBMITTED', timestamp: '08:30 AM', note: 'Request logged for Kampoo Ward 14' },
      { status: 'MATCHED', timestamp: '08:31 AM', note: 'Matched to City Warmth Foundation (shortage of 10)' },
    ],
  },
  {
    id: 'REQ-108',
    requesterName: 'Suresh Dhakad',
    item: 'jackets',
    quantity: 18,
    reservedQuantity: 0,
    location: 'Thatipur Construction Camp',
    urgency: 'MEDIUM',
    status: 'SUBMITTED',
    suggestedNgoId: 'ngo-gwalior-relief',
    aiReason: 'Suggested because it has 50 jackets in stock, 4 km away',
    distanceKm: 4.0,
    createdAt: '2026-12-18T03:20:00Z',
    updatedAt: '2026-12-18T03:20:00Z',
    timeline: [
      { status: 'SUBMITTED', timestamp: '08:50 AM', note: 'Awaiting NGO coordinator review' },
    ],
  },
  {
    id: 'REQ-109',
    requesterName: 'Farida Begum',
    item: 'blankets',
    quantity: 30,
    reservedQuantity: 0,
    location: 'Maharaj Bada Pavement Camp',
    urgency: 'HIGH',
    status: 'COMPLETED',
    suggestedNgoId: 'ngo-gwalior-relief',
    aiReason: 'Chosen because it had 100+ blankets in stock, 4 km away',
    distanceKm: 4.0,
    volunteerName: 'Priya Nair',
    createdAt: '2026-12-17T21:00:00Z',
    updatedAt: '2026-12-17T23:45:00Z',
    timeline: [
      { status: 'SUBMITTED', timestamp: 'Yesterday 09:00 PM', note: 'Submitted for Maharaj Bada camp' },
      { status: 'MATCHED', timestamp: 'Yesterday 09:01 PM', note: 'Matched to Gwalior Relief Trust' },
      { status: 'APPROVED', timestamp: 'Yesterday 09:15 PM', note: '30 blankets approved' },
      { status: 'ASSIGNED', timestamp: 'Yesterday 09:30 PM', note: 'Claimed by Priya Nair' },
      { status: 'IN_TRANSIT', timestamp: 'Yesterday 10:05 PM', note: 'On the way to Maharaj Bada' },
      { status: 'COMPLETED', timestamp: 'Yesterday 11:45 PM', note: 'Handover confirmed by shelter lead' },
    ],
  },
  {
    id: 'REQ-110',
    requesterName: 'Vikram Sengar',
    item: 'blankets',
    quantity: 15,
    reservedQuantity: 0,
    location: 'Bahodapur Transit Halt',
    urgency: 'LOW',
    status: 'CANCELLED',
    suggestedNgoId: 'ngo-shelter-aid',
    aiReason: 'Suggested because it was 2.5 km away',
    distanceKm: 2.5,
    createdAt: '2026-12-17T20:00:00Z',
    updatedAt: '2026-12-17T21:10:00Z',
    timeline: [
      { status: 'SUBMITTED', timestamp: 'Yesterday 08:00 PM', note: 'Submitted from Bahodapur' },
      { status: 'MATCHED', timestamp: 'Yesterday 08:02 PM', note: 'Matched to Shelter Aid Society' },
      { status: 'CANCELLED', timestamp: 'Yesterday 09:10 PM', note: 'Cancelled by requester (local shelter arranged)' },
    ],
  },
];

function nowTimeLabel(): string {
  const now = new Date();
  return now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

function adjustNgoInventory(
  ngos: NgoOrganisation[],
  ngoId: string,
  item: ItemType,
  updater: (entry: StockEntry) => StockEntry
): NgoOrganisation[] {
  return ngos.map((n) => {
    if (n.id !== ngoId) return n;
    return {
      ...n,
      inventory: {
        ...n.inventory,
        [item]: updater(n.inventory[item]),
      },
    };
  });
}

function buildNewRequest(
  input: CreateRequestInput,
  ngos: NgoOrganisation[],
  existingCount: number
): { created: ReliefRequest; match: ReturnType<typeof detectBestNgoMatch> } {
  const match = detectBestNgoMatch(
    {
      item: input.item,
      quantity: input.quantity,
      location: input.location,
      urgency: input.urgency,
    },
    ngos
  );
  const nextNum = 111 + existingCount - INITIAL_REQUESTS.length;
  const newId = `REQ-${nextNum}`;
  const timeLabel = nowTimeLabel();
  const created: ReliefRequest = {
    id: newId,
    requesterName: input.requesterName || 'Shelter Coordinator',
    rawInput: input.rawInput,
    item: input.item,
    quantity: input.quantity,
    reservedQuantity: 0,
    location: input.location,
    urgency: input.urgency,
    status: 'MATCHED',
    suggestedNgoId: match.ngo.id,
    aiReason: match.reason,
    distanceKm: match.ngo.distanceKm,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    timeline: [
      { status: 'SUBMITTED', timestamp: timeLabel, note: 'Request logged via SheetSetu chat' },
      {
        status: 'MATCHED',
        timestamp: timeLabel,
        note: `Suggested ${match.ngo.name} (${match.ngo.distanceKm} km)`,
      },
    ],
  };
  return { created, match };
}

function applyApproveRequest(
  requestId: string,
  requests: ReliefRequest[],
  ngos: NgoOrganisation[]
): {
  ok: boolean;
  reason?: string;
  ngo?: NgoOrganisation;
  target?: ReliefRequest;
  reserveAmount: number;
  isPartial: boolean;
  nextNgos: NgoOrganisation[];
  nextRequests: ReliefRequest[];
  updated?: ReliefRequest;
} {
  const target = requests.find((r) => r.id === requestId);
  if (!target) {
    return {
      ok: false,
      reason: 'Request not found',
      reserveAmount: 0,
      isPartial: false,
      nextNgos: ngos,
      nextRequests: requests,
    };
  }
  const ngo = ngos.find((n) => n.id === target.suggestedNgoId);
  if (!ngo) {
    return {
      ok: false,
      reason: 'Suggested NGO not found',
      target,
      reserveAmount: 0,
      isPartial: false,
      nextNgos: ngos,
      nextRequests: requests,
    };
  }
  const available = ngo.inventory[target.item].available;
  if (available <= 0) {
    return {
      ok: false,
      reason: '0 units available',
      ngo,
      target,
      reserveAmount: 0,
      isPartial: false,
      nextNgos: ngos,
      nextRequests: requests,
    };
  }

  const reserveAmount = Math.min(available, target.quantity);
  const isPartial = reserveAmount < target.quantity;
  const nextNgos = adjustNgoInventory(ngos, ngo.id, target.item, (entry) => ({
    ...entry,
    available: Math.max(0, entry.available - reserveAmount),
    reserved: entry.reserved + reserveAmount,
  }));

  const timeLabel = nowTimeLabel();
  let updated: ReliefRequest | undefined;
  const nextRequests = requests.map((r) => {
    if (r.id !== requestId) return r;
    const newEvents = [...r.timeline];
    if (!newEvents.some((e) => e.status === 'MATCHED')) {
      newEvents.push({
        status: 'MATCHED',
        timestamp: timeLabel,
        note: `Confirmed match with ${ngo.name}`,
      });
    }
    newEvents.push({
      status: 'APPROVED',
      timestamp: timeLabel,
      note: isPartial
        ? `Partially approved ${reserveAmount} of ${r.quantity} units (shortage ${r.quantity - reserveAmount})`
        : `${reserveAmount} units reserved by ${ngo.name}`,
    });
    updated = {
      ...r,
      status: 'APPROVED' as RequestStatus,
      reservedQuantity: reserveAmount,
      updatedAt: new Date().toISOString(),
      timeline: newEvents,
    };
    return updated;
  });

  return {
    ok: true,
    ngo,
    target,
    reserveAmount,
    isPartial,
    nextNgos,
    nextRequests,
    updated,
  };
}

function applyDeclineRequest(
  requestId: string,
  reason: string | undefined,
  requests: ReliefRequest[],
  ngos: NgoOrganisation[],
  locks: Record<string, boolean>
): {
  nextNgos: NgoOrganisation[];
  nextRequests: ReliefRequest[];
  updated?: ReliefRequest;
  nextMatch: ReturnType<typeof detectBestNgoMatch> | null;
} | null {
  const target = requests.find((r) => r.id === requestId);
  if (!target || target.status === 'COMPLETED' || target.status === 'CANCELLED') {
    return null;
  }

  const savedReason =
    reason?.trim() || 'Declined by NGO coordinator due to stock or routing constraints';
  const decliningNgoId = target.suggestedNgoId;
  const decliningNgo = ngos.find((n) => n.id === decliningNgoId);

  const releaseQty = target.reservedQuantity;
  const nextNgos =
    releaseQty > 0 && decliningNgoId
      ? adjustNgoInventory(ngos, decliningNgoId, target.item, (entry) => ({
          ...entry,
          available: entry.available + releaseQty,
          reserved: Math.max(0, entry.reserved - releaseQty),
        }))
      : ngos;

  delete locks[requestId];

  const nextDeclinedNgoIds = Array.from(
    new Set([...(target.declinedNgoIds ?? []), ...(decliningNgoId ? [decliningNgoId] : [])])
  );
  const eligibleNgos = nextNgos.filter((n) => !nextDeclinedNgoIds.includes(n.id));
  const nextMatch =
    eligibleNgos.length > 0
      ? detectBestNgoMatch(
          {
            item: target.item,
            quantity: target.quantity,
            location: target.location,
            urgency: target.urgency,
          },
          nextNgos,
          nextDeclinedNgoIds
        )
      : null;

  const timeLabel = nowTimeLabel();
  let updated: ReliefRequest | undefined;
  const nextRequests = requests.map((r) => {
    if (r.id !== requestId) return r;
    updated = {
      ...r,
      status: 'MATCHED',
      reservedQuantity: 0,
      volunteerName: undefined,
      declinedNgoIds: nextDeclinedNgoIds,
      declineReason: savedReason,
      suggestedNgoId: nextMatch ? nextMatch.ngo.id : '',
      aiReason: nextMatch
        ? nextMatch.reason
        : 'All partner NGOs have declined this request; awaiting manual reassignment',
      distanceKm: nextMatch ? nextMatch.ngo.distanceKm : 0,
      updatedAt: new Date().toISOString(),
      timeline: [
        ...r.timeline,
        {
          status: 'MATCHED',
          timestamp: timeLabel,
          note: nextMatch
            ? `Declined by ${decliningNgo?.name ?? 'NGO'} (${savedReason}); returned to matching → ${nextMatch.ngo.name}`
            : `Declined by ${decliningNgo?.name ?? 'NGO'} (${savedReason}); no remaining NGOs to suggest`,
        },
      ],
    };
    return updated;
  });

  return { nextNgos, nextRequests, updated, nextMatch };
}

function applyUpdateStock(
  ngoId: string,
  item: ItemType,
  newAvailable: number,
  ngos: NgoOrganisation[]
): { safeVal: number; nextNgos: NgoOrganisation[]; updatedNgo?: NgoOrganisation } {
  const safeVal = Math.max(0, Math.min(2000, Math.round(newAvailable)));
  const nextNgos = adjustNgoInventory(ngos, ngoId, item, (entry) => ({
    ...entry,
    available: safeVal,
    capacity: Math.max(entry.capacity, safeVal + entry.reserved),
  }));
  return {
    safeVal,
    nextNgos,
    updatedNgo: nextNgos.find((n) => n.id === ngoId),
  };
}

function applyClaimTask(
  requestId: string,
  volunteerName: string,
  requests: ReliefRequest[],
  locks: Record<string, boolean>
): {
  ok: boolean;
  message: string;
  nextRequests: ReliefRequest[];
  updated?: ReliefRequest;
} {
  const existing = requests.find((r) => r.id === requestId);
  if (!existing || existing.status !== 'APPROVED' || locks[requestId]) {
    return {
      ok: false,
      message: 'Another volunteer already claimed this task',
      nextRequests: requests,
    };
  }

  locks[requestId] = true;
  let updated: ReliefRequest | undefined;
  const nextRequests = requests.map((r) => {
    if (r.id !== requestId) return r;
    updated = {
      ...r,
      status: 'ASSIGNED',
      volunteerName,
      updatedAt: new Date().toISOString(),
      timeline: [
        ...r.timeline,
        {
          status: 'ASSIGNED',
          timestamp: nowTimeLabel(),
          note: `Claimed by ${volunteerName}`,
        },
      ],
    };
    return updated;
  });

  return { ok: true, message: 'Claimed successfully', nextRequests, updated };
}

function applyPickUpTask(
  requestId: string,
  requests: ReliefRequest[],
  note = 'Picked up from NGO centre and en route to drop-off'
): { nextRequests: ReliefRequest[]; updated?: ReliefRequest } {
  let updated: ReliefRequest | undefined;
  const nextRequests = requests.map((r) => {
    if (r.id !== requestId || r.status !== 'ASSIGNED') return r;
    updated = {
      ...r,
      status: 'IN_TRANSIT',
      updatedAt: new Date().toISOString(),
      timeline: [
        ...r.timeline,
        {
          status: 'IN_TRANSIT',
          timestamp: nowTimeLabel(),
          note,
        },
      ],
    };
    return updated;
  });
  return { nextRequests, updated };
}

function applyCompleteDelivery(
  requestId: string,
  note: string,
  requests: ReliefRequest[],
  ngos: NgoOrganisation[]
): { nextNgos: NgoOrganisation[]; nextRequests: ReliefRequest[]; updated?: ReliefRequest } | null {
  const target = requests.find((r) => r.id === requestId);
  if (!target || target.status === 'COMPLETED' || target.status === 'CANCELLED') return null;

  const unitsToDistribute = target.reservedQuantity;
  const nextNgos =
    unitsToDistribute > 0
      ? adjustNgoInventory(ngos, target.suggestedNgoId, target.item, (entry) => ({
          ...entry,
          reserved: Math.max(0, entry.reserved - unitsToDistribute),
          distributed: entry.distributed + unitsToDistribute,
        }))
      : ngos;

  let updated: ReliefRequest | undefined;
  const nextRequests = requests.map((r) => {
    if (r.id !== requestId) return r;
    updated = {
      ...r,
      status: 'COMPLETED',
      reservedQuantity: 0,
      updatedAt: new Date().toISOString(),
      timeline: [
        ...r.timeline,
        {
          status: 'COMPLETED',
          timestamp: nowTimeLabel(),
          note,
        },
      ],
    };
    return updated;
  });

  return { nextNgos, nextRequests, updated };
}

function applyChangeQuantity(
  requestId: string,
  newQuantity: number,
  requests: ReliefRequest[],
  ngos: NgoOrganisation[]
): {
  ok: boolean;
  message: string;
  safeQty: number;
  isReservedStage: boolean;
  ngo?: NgoOrganisation;
  nextNgos: NgoOrganisation[];
  nextRequests: ReliefRequest[];
  updated?: ReliefRequest;
} {
  const safeQty = Math.max(1, Math.min(500, Math.round(newQuantity)));
  const target = requests.find((r) => r.id === requestId);
  if (!target) {
    return {
      ok: false,
      message: 'Request not found',
      safeQty,
      isReservedStage: false,
      nextNgos: ngos,
      nextRequests: requests,
    };
  }

  const ngo = ngos.find((n) => n.id === target.suggestedNgoId);
  const isReservedStage = ['APPROVED', 'ASSIGNED', 'IN_TRANSIT'].includes(target.status);
  let nextNgos = ngos;

  if (isReservedStage) {
    if (!ngo) {
      return {
        ok: false,
        message: 'NGO not found',
        safeQty,
        isReservedStage,
        nextNgos: ngos,
        nextRequests: requests,
      };
    }
    const currentReserved = target.reservedQuantity;
    const delta = safeQty - currentReserved;
    const available = ngo.inventory[target.item].available;

    if (delta > available) {
      return {
        ok: false,
        message: `Only ${available + currentReserved} total units available at ${ngo.name}`,
        safeQty,
        isReservedStage,
        ngo,
        nextNgos: ngos,
        nextRequests: requests,
      };
    }

    nextNgos = adjustNgoInventory(ngos, ngo.id, target.item, (entry) => ({
      ...entry,
      available: entry.available - delta,
      reserved: Math.max(0, entry.reserved + delta),
    }));
  }

  let updated: ReliefRequest | undefined;
  const nextRequests = requests.map((r) => {
    if (r.id !== requestId) return r;
    updated = {
      ...r,
      quantity: safeQty,
      reservedQuantity: isReservedStage ? safeQty : r.reservedQuantity,
      updatedAt: new Date().toISOString(),
      timeline: [
        ...r.timeline,
        {
          status: r.status,
          timestamp: nowTimeLabel(),
          note: isReservedStage
            ? `Quantity updated ${r.quantity} → ${safeQty}; reserved stock adjusted`
            : `Quantity updated ${r.quantity} → ${safeQty}`,
        },
      ],
    };
    return updated;
  });

  return {
    ok: true,
    message: 'Updated',
    safeQty,
    isReservedStage,
    ngo,
    nextNgos,
    nextRequests,
    updated,
  };
}

function applyCancelRequest(
  requestId: string,
  requests: ReliefRequest[],
  ngos: NgoOrganisation[]
): {
  releaseQty: number;
  nextNgos: NgoOrganisation[];
  nextRequests: ReliefRequest[];
  updated?: ReliefRequest;
} | null {
  const target = requests.find((r) => r.id === requestId);
  if (!target || target.status === 'COMPLETED' || target.status === 'CANCELLED') return null;

  const releaseQty = target.reservedQuantity;
  const nextNgos =
    releaseQty > 0
      ? adjustNgoInventory(ngos, target.suggestedNgoId, target.item, (entry) => ({
          ...entry,
          available: entry.available + releaseQty,
          reserved: Math.max(0, entry.reserved - releaseQty),
        }))
      : ngos;

  let updated: ReliefRequest | undefined;
  const nextRequests = requests.map((r) => {
    if (r.id !== requestId) return r;
    updated = {
      ...r,
      status: 'CANCELLED',
      reservedQuantity: 0,
      updatedAt: new Date().toISOString(),
      timeline: [
        ...r.timeline,
        {
          status: 'CANCELLED',
          timestamp: nowTimeLabel(),
          note:
            releaseQty > 0
              ? `Cancelled by requester; ${releaseQty} reserved units released back to NGO`
              : 'Cancelled by requester',
        },
      ],
    };
    return updated;
  });

  return { releaseQty, nextNgos, nextRequests, updated };
}

// Standalone imperative mock store used by src/lib/api.ts when VITE_USE_MOCK === "true"
let mockNgos: NgoOrganisation[] = INITIAL_NGOS;
let mockRequests: ReliefRequest[] = INITIAL_REQUESTS;
const mockClaimLocks: Record<string, boolean> = {};

function createHttpError(status: number, message: string): Error & { status: number } {
  return Object.assign(new Error(message), { status });
}

export const mockApiHandlers = {
  async createRequest(input: CreateRequestInput): Promise<ReliefRequest> {
    const { created } = buildNewRequest(input, mockNgos, mockRequests.length);
    mockRequests = [created, ...mockRequests];
    return created;
  },

  async listRequests(filter?: { status?: RequestStatus; ngoId?: string }): Promise<ReliefRequest[]> {
    return mockRequests.filter((r) => {
      if (filter?.status && r.status !== filter.status) return false;
      if (filter?.ngoId && r.suggestedNgoId !== filter.ngoId) return false;
      return true;
    });
  },

  async getMatches(requestId: string): Promise<MatchSuggestion> {
    const target = mockRequests.find((r) => r.id === requestId);
    if (!target) {
      throw createHttpError(404, `Request ${requestId} not found`);
    }
    const excludedNgoIds = target.declinedNgoIds ?? [];
    const eligible = mockNgos.filter((n) => !excludedNgoIds.includes(n.id));
    if (eligible.length === 0) {
      return {
        requestId,
        suggestedNgo: null,
        reason: 'All partner NGOs have declined this request; awaiting manual reassignment',
        hasShortage: true,
        available: 0,
        excludedNgoIds,
      };
    }
    const match = detectBestNgoMatch(
      {
        item: target.item,
        quantity: target.quantity,
        location: target.location,
        urgency: target.urgency,
      },
      mockNgos,
      excludedNgoIds
    );
    return {
      requestId,
      suggestedNgo: match.ngo,
      reason: match.reason,
      hasShortage: match.hasShortage,
      available: match.available,
      excludedNgoIds,
    };
  },

  async approveRequest(requestId: string): Promise<ReliefRequest> {
    const result = applyApproveRequest(requestId, mockRequests, mockNgos);
    if (!result.ok || !result.updated) {
      throw createHttpError(result.target ? 409 : 404, result.reason ?? 'Cannot approve request');
    }
    mockNgos = result.nextNgos;
    mockRequests = result.nextRequests;
    return result.updated;
  },

  async declineRequest(requestId: string, reason?: string): Promise<ReliefRequest> {
    const result = applyDeclineRequest(requestId, reason, mockRequests, mockNgos, mockClaimLocks);
    if (!result || !result.updated) {
      throw createHttpError(404, `Request ${requestId} not found or already finalized`);
    }
    mockNgos = result.nextNgos;
    mockRequests = result.nextRequests;
    return result.updated;
  },

  async claimTask(requestId: string, volunteerName = 'You (Volunteer)'): Promise<ReliefRequest> {
    const result = applyClaimTask(requestId, volunteerName, mockRequests, mockClaimLocks);
    if (!result.ok || !result.updated) {
      throw createHttpError(409, 'Already claimed');
    }
    mockRequests = result.nextRequests;
    return result.updated;
  },

  async updateTaskStatus(
    requestId: string,
    status: Extract<RequestStatus, 'IN_TRANSIT' | 'COMPLETED'>,
    note?: string
  ): Promise<ReliefRequest> {
    if (status === 'IN_TRANSIT') {
      const result = applyPickUpTask(
        requestId,
        mockRequests,
        note ?? 'Picked up from NGO centre and en route to drop-off'
      );
      if (!result.updated) {
        throw createHttpError(404, `Task ${requestId} is not in ASSIGNED state`);
      }
      mockRequests = result.nextRequests;
      return result.updated;
    }

    const result = applyCompleteDelivery(
      requestId,
      note ?? 'Delivered by volunteer at drop-off location',
      mockRequests,
      mockNgos
    );
    if (!result || !result.updated) {
      throw createHttpError(404, `Task ${requestId} cannot be completed`);
    }
    mockNgos = result.nextNgos;
    mockRequests = result.nextRequests;
    return result.updated;
  },

  async updateRequestQuantity(requestId: string, quantity: number): Promise<ReliefRequest> {
    const result = applyChangeQuantity(requestId, quantity, mockRequests, mockNgos);
    if (!result.ok || !result.updated) {
      throw createHttpError(400, result.message);
    }
    mockNgos = result.nextNgos;
    mockRequests = result.nextRequests;
    return result.updated;
  },

  async cancelRequest(requestId: string): Promise<ReliefRequest> {
    const result = applyCancelRequest(requestId, mockRequests, mockNgos);
    if (!result || !result.updated) {
      throw createHttpError(404, `Request ${requestId} cannot be cancelled`);
    }
    mockNgos = result.nextNgos;
    mockRequests = result.nextRequests;
    return result.updated;
  },

  async getInventory(ngoId?: string): Promise<NgoOrganisation[]> {
    return ngoId ? mockNgos.filter((n) => n.id === ngoId) : mockNgos;
  },

  async updateInventory(
    ngoId: string,
    item: ItemType,
    available: number
  ): Promise<NgoOrganisation> {
    const result = applyUpdateStock(ngoId, item, available, mockNgos);
    if (!result.updatedNgo) {
      throw createHttpError(404, `NGO ${ngoId} not found`);
    }
    mockNgos = result.nextNgos;
    return result.updatedNgo;
  },
};

interface SheetSetuContextValue {
  role: UserRole;
  setRole: (role: UserRole) => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  ngos: NgoOrganisation[];
  requests: ReliefRequest[];
  isLoading: boolean;
  error: string | null;
  retryLoad: () => void;
  refreshFromApi: () => Promise<void>;
  simulateErrorState: () => void;
  toasts: ToastMessage[];
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  submitNewRequest: (input: CreateRequestInput) => Promise<ReliefRequest>;
  approveRequest: (requestId: string) => Promise<boolean>;
  declineRequest: (requestId: string, reason?: string) => Promise<void>;
  updateNgoStock: (ngoId: string, item: ItemType, newAvailable: number) => Promise<void>;
  claimTask: (requestId: string, volunteerName?: string) => Promise<{ ok: boolean; message: string }>;
  simulateRaceClaim: (requestId: string) => Promise<void>;
  markPickedUp: (requestId: string) => Promise<void>;
  markDelivered: (requestId: string) => Promise<void>;
  changeRequestQuantity: (requestId: string, newQuantity: number) => Promise<{ ok: boolean; message: string }>;
  cancelRequest: (requestId: string) => Promise<void>;
  confirmReceived: (requestId: string) => Promise<void>;
}

const SheetSetuContext = createContext<SheetSetuContextValue | null>(null);

export function SheetSetuProvider({ children }: { children: React.ReactNode }) {
  const [role, setRole] = useState<UserRole>('requester');
  const [language, setLanguage] = useState<Language>('en');
  const [ngos, setNgos] = useState<NgoOrganisation[]>(() => (USE_LIVE_API ? [] : INITIAL_NGOS));
  const [requests, setRequests] = useState<ReliefRequest[]>(() =>
    USE_LIVE_API ? [] : INITIAL_REQUESTS
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const refreshFromApi = useCallback(async () => {
    if (!USE_LIVE_API) return;
    const [inventory, requestList] = await Promise.all([
      liveApi.getInventory(),
      liveApi.listRequests(),
    ]);
    setNgos(inventory);
    setRequests(requestList);
  }, []);

  const runWith404Retry = useCallback(
    async <T,>(
      requestId: string,
      action: (targetId: string) => Promise<T>,
      options: { isTaskAction?: boolean } = {}
    ): Promise<T> => {
      try {
        return await action(requestId);
      } catch (err) {
        if (!(err instanceof ApiError && err.status === 404)) {
          throw err;
        }
        try {
          await refreshFromApi();
        } catch {
          // Ignore refresh error before retry
        }
        await new Promise((resolve) => window.setTimeout(resolve, 700));
        let retryId = requestId;
        if (options.isTaskAction) {
          try {
            const foundTaskId = await liveApi.findTaskIdByRequestId(requestId);
            if (foundTaskId) {
              retryId = foundTaskId;
            }
          } catch {
            // Fall back to original requestId
          }
        }
        try {
          return await action(retryId);
        } catch (retryErr) {
          if (retryErr instanceof ApiError && retryErr.status === 404) {
            try {
              await refreshFromApi();
            } catch {
              // Ignore refresh error
            }
            throw new ApiError(
              404,
              'This request was not found on the server. It may have been reset. Please create it again.'
            );
          }
          throw retryErr;
        }
      }
    },
    [refreshFromApi]
  );

  // Initial load — live API when VITE_USE_MOCK=false, else mock delay
  useEffect(() => {
    let cancelled = false;
    if (!USE_LIVE_API) {
      const timer = window.setTimeout(() => {
        if (!cancelled) setIsLoading(false);
      }, 380);
      return () => {
        cancelled = true;
        window.clearTimeout(timer);
      };
    }

    (async () => {
      try {
        setError(null);
        await refreshFromApi();
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to reach SheetSetu API. Check VITE_API_BASE_URL.'
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    const pollTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshFromApi().catch(() => undefined);
      }
    }, 3000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void refreshFromApi().catch(() => undefined);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      window.clearInterval(pollTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [refreshFromApi]);

  const retryLoad = useCallback(() => {
    setError(null);
    setIsLoading(true);
    if (!USE_LIVE_API) {
      window.setTimeout(() => setIsLoading(false), 350);
      return;
    }
    void (async () => {
      try {
        await refreshFromApi();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Retry failed');
      } finally {
        setIsLoading(false);
      }
    })();
  }, [refreshFromApi]);

  const simulateErrorState = useCallback(() => {
    setError('Unable to reach local relief sync channel. Please retry.');
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { ...toast, id }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4500);
    },
    [dismissToast]
  );

  // Synchronous lock map to guarantee atomic concurrent claim simulation
  const claimLockRef = React.useRef<Record<string, boolean>>({});

  const submitNewRequest = useCallback(
    async (input: CreateRequestInput): Promise<ReliefRequest> => {
      if (USE_LIVE_API) {
        try {
          const created = await liveApi.createRequest(input);
          await refreshFromApi();
          addToast({
            type: 'success',
            title: `Request ${created.id} submitted`,
            description: created.aiReason || 'Matched for human approval.',
          });
          return created;
        } catch (err) {
          addToast({
            type: 'error',
            title: 'Could not submit request',
            description: err instanceof Error ? err.message : 'Unable to reach SheetSetu API.',
          });
          throw err;
        }
      }
      const { created, match } = buildNewRequest(input, ngos, requests.length);
      setRequests((prev) => [created, ...prev]);
      addToast({
        type: match.hasShortage ? 'warning' : 'success',
        title: `Request ${created.id} submitted`,
        description: match.hasShortage
          ? `Matched to ${match.ngo.name} with a partial stock warning.`
          : `Matched to ${match.ngo.name} for human approval.`,
      });
      return created;
    },
    [ngos, requests.length, addToast, refreshFromApi]
  );

  const approveRequest = useCallback(
    async (requestId: string): Promise<boolean> => {
      if (USE_LIVE_API) {
        try {
          await runWith404Retry(requestId, (id) => liveApi.approveRequest(id));
          await refreshFromApi();
          addToast({
            type: 'success',
            title: `Approved ${requestId}`,
            description: 'Stock reserved. Volunteer task is now live.',
          });
          return true;
        } catch (err) {
          try {
            await refreshFromApi();
          } catch {
            // Keep error toast even if refresh fails
          }
          const rawMsg = err instanceof Error ? err.message : '';
          const isTimeout = err instanceof ApiError && err.status === 408;
          const isGenericConflict =
            (err instanceof ApiError && err.status === 409) ||
            /already\s*claimed/i.test(rawMsg);
          const isStockError =
            isGenericConflict || /stock|insufficient|available/i.test(rawMsg);
          const hasSpecificServerMessage =
            Boolean(rawMsg) &&
            !/already\s*claimed/i.test(rawMsg) &&
            !/^Request failed with status \d+$/i.test(rawMsg);
          const description = isTimeout
            ? 'This is taking too long. Please try again'
            : isStockError
              ? hasSpecificServerMessage
                ? rawMsg
                : 'Not enough stock for this request. Stock may have changed'
              : rawMsg || 'Unknown error';
          addToast({
            type: 'error',
            title: isTimeout ? 'This is taking too long. Please try again' : 'Approve failed',
            description,
          });
          return false;
        }
      }
      const result = applyApproveRequest(requestId, requests, ngos);
      if (!result.ok) {
        if (result.ngo && result.target && result.reason === '0 units available') {
          addToast({
            type: 'error',
            title: 'Cannot approve — 0 units available',
            description: `${result.ngo.name} currently has no ${result.target.item.replace('_', ' ')} left.`,
          });
        }
        return false;
      }

      setNgos(result.nextNgos);
      setRequests(result.nextRequests);
      addToast({
        type: result.isPartial ? 'warning' : 'success',
        title: result.isPartial
          ? `Approved available ${result.reserveAmount} of ${result.target!.quantity}`
          : `Approved ${requestId}`,
        description: `Reserved ${result.reserveAmount} ${result.target!.item.replace('_', ' ')} at ${result.ngo!.name}. Volunteer task is now live.`,
      });
      return true;
    },
    [requests, ngos, addToast, refreshFromApi]
  );

  const declineRequest = useCallback(
    async (requestId: string, reason?: string) => {
      if (USE_LIVE_API) {
        try {
          await runWith404Retry(requestId, (id) => liveApi.declineRequest(id, reason || 'Declined by NGO'));
          await refreshFromApi();
          addToast({
            type: 'info',
            title: 'Request returned to matching',
            description: `${requestId} re-queued for another centre.`,
          });
        } catch (err) {
          try {
            await refreshFromApi();
          } catch {
            // Keep error toast even if refresh fails
          }
          const isTimeout = err instanceof ApiError && err.status === 408;
          const msg = err instanceof Error ? err.message : 'Unable to reach SheetSetu API.';
          addToast({
            type: 'error',
            title: isTimeout ? 'This is taking too long. Please try again' : 'Decline failed',
            description: msg,
          });
        }
        return;
      }
      const result = applyDeclineRequest(requestId, reason, requests, ngos, claimLockRef.current);
      if (!result) return;

      setNgos(result.nextNgos);
      setRequests(result.nextRequests);
      addToast({
        type: 'info',
        title: 'Request returned to matching',
        description: result.nextMatch
          ? `${requestId} re-matched to ${result.nextMatch.ngo.name}.`
          : `${requestId} has no remaining NGOs to suggest.`,
      });
    },
    [requests, ngos, addToast, refreshFromApi]
  );

  const updateNgoStock = useCallback(
    async (ngoId: string, item: ItemType, newAvailable: number) => {
      if (USE_LIVE_API) {
        try {
          await liveApi.updateInventory(ngoId, item, newAvailable);
          await refreshFromApi();
          addToast({
            type: 'success',
            title: 'Inventory updated',
            description: `Available stock set to ${newAvailable}.`,
          });
        } catch (err) {
          addToast({
            type: 'error',
            title: 'Inventory update failed',
            description: err instanceof Error ? err.message : 'Unable to reach SheetSetu API.',
          });
        }
        return;
      }
      const result = applyUpdateStock(ngoId, item, newAvailable, ngos);
      setNgos(result.nextNgos);
      addToast({
        type: 'success',
        title: 'Inventory updated',
        description: `Available stock set to ${result.safeVal}.`,
      });
    },
    [ngos, addToast, refreshFromApi]
  );

  const claimTask = useCallback(
    async (
      requestId: string,
      volunteerName = 'You (Volunteer)'
    ): Promise<{ ok: boolean; message: string }> => {
      if (USE_LIVE_API) {
        try {
          await runWith404Retry(requestId, (id) => liveApi.claimTask(id, volunteerName), { isTaskAction: true });
          await refreshFromApi();
          addToast({
            type: 'success',
            title: `Task ${requestId} claimed`,
            description:
              volunteerName === 'You (Volunteer)'
                ? 'Added to My Tasks. Head to pickup point.'
                : `Assigned to ${volunteerName}.`,
          });
          return { ok: true, message: 'Claimed successfully' };
        } catch (err) {
          try {
            await refreshFromApi();
          } catch {
            // Keep toast feedback even if refresh fails
          }
          const isTimeout = err instanceof ApiError && err.status === 408;
          const isConflict = err instanceof ApiError && err.status === 409;
          const message = isTimeout
            ? 'This is taking too long. Please try again'
            : isConflict
              ? 'Another volunteer already claimed this task'
              : err instanceof Error
                ? err.message
                : 'Claim failed';
          addToast({
            type: isConflict ? 'warning' : 'error',
            title: message,
            description: isConflict
              ? `Task ${requestId} is no longer open for claiming.`
              : message,
          });
          return { ok: false, message };
        }
      }
      const result = applyClaimTask(requestId, volunteerName, requests, claimLockRef.current);
      if (!result.ok) {
        addToast({
          type: 'warning',
          title: result.message,
          description: `Task ${requestId} is no longer open for claiming.`,
        });
        return { ok: false, message: result.message };
      }

      setRequests(result.nextRequests);
      addToast({
        type: 'success',
        title: `Task ${requestId} claimed`,
        description:
          volunteerName === 'You (Volunteer)'
            ? 'Added to My Tasks. Head to pickup point.'
            : `Assigned to ${volunteerName}.`,
      });
      return { ok: true, message: result.message };
    },
    [requests, addToast, refreshFromApi]
  );

  const simulateRaceClaim = useCallback(
    async (requestId: string) => {
      const target = requests.find((r) => r.id === requestId);
      if (!target || target.status !== 'APPROVED') {
        addToast({
          type: 'info',
          title: 'No open task to race on',
          description: 'Approve a request in NGO Hub first to test concurrent claiming.',
        });
        return;
      }

      // Volunteer B (Rohan) grabs the atomic lock right as Volunteer A (You) taps Claim
      const firstResult = await claimTask(requestId, 'Rohan Mehta (Volunteer B)');
      if (firstResult.ok) {
        window.setTimeout(() => {
          void claimTask(requestId, 'You (Volunteer)');
        }, 280);
      }
    },
    [requests, claimTask, addToast]
  );

  const markPickedUp = useCallback(
    async (requestId: string) => {
      if (USE_LIVE_API) {
        try {
          await runWith404Retry(requestId, (id) => liveApi.updateTaskStatus(id, 'IN_TRANSIT'), { isTaskAction: true });
          await refreshFromApi();
        } catch (err) {
          try {
            await refreshFromApi();
          } catch {
            // Keep error toast even if refresh fails
          }
          const isTimeout = err instanceof ApiError && err.status === 408;
          const msg = err instanceof Error ? err.message : 'Unable to reach SheetSetu API.';
          addToast({
            type: 'error',
            title: isTimeout ? 'This is taking too long. Please try again' : 'Could not update status',
            description: msg,
          });
          return;
        }
      } else {
        setRequests((prev) => applyPickUpTask(requestId, prev).nextRequests);
      }
      addToast({
        type: 'info',
        title: `${requestId} marked In Transit`,
        description: 'Requester can now see live transit status.',
      });
    },
    [addToast, refreshFromApi]
  );

  const completeDelivery = useCallback(
    async (requestId: string, note: string): Promise<boolean> => {
      if (USE_LIVE_API) {
        try {
          await runWith404Retry(requestId, (id) => liveApi.updateTaskStatus(id, 'COMPLETED', note), { isTaskAction: true });
          await refreshFromApi();
          return true;
        } catch (err) {
          try {
            await refreshFromApi();
          } catch {
            // Keep error toast even if refresh fails
          }
          const isTimeout = err instanceof ApiError && err.status === 408;
          const msg = err instanceof Error ? err.message : 'Unable to reach SheetSetu API.';
          addToast({
            type: 'error',
            title: isTimeout ? 'This is taking too long. Please try again' : 'Could not complete delivery',
            description: msg,
          });
          return false;
        }
      }
      const result = applyCompleteDelivery(requestId, note, requests, ngos);
      if (!result) return false;
      setNgos(result.nextNgos);
      setRequests(result.nextRequests);
      return true;
    },
    [requests, ngos, addToast, refreshFromApi]
  );

  const markDelivered = useCallback(
    async (requestId: string) => {
      const ok = await completeDelivery(requestId, 'Delivered by volunteer at drop-off location');
      if (!ok) return;
      addToast({
        type: 'success',
        title: `${requestId} delivered`,
        description: 'Reserved stock moved to Distributed.',
      });
    },
    [completeDelivery, addToast]
  );

  const confirmReceived = useCallback(
    async (requestId: string) => {
      const ok = await completeDelivery(requestId, 'Confirmed received by requester at shelter');
      if (!ok) return;
      addToast({
        type: 'success',
        title: 'Receipt confirmed!',
        description: `Request ${requestId} is now marked Completed.`,
      });
    },
    [completeDelivery, addToast]
  );

  const changeRequestQuantity = useCallback(
    async (requestId: string, newQuantity: number): Promise<{ ok: boolean; message: string }> => {
      if (USE_LIVE_API) {
        try {
          await runWith404Retry(requestId, (id) => liveApi.updateRequestQuantity(id, newQuantity));
          await refreshFromApi();
          addToast({
            type: 'success',
            title: `Quantity updated to ${newQuantity}`,
            description: 'Reservation adjusted on the server.',
          });
          return { ok: true, message: 'Updated' };
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Update failed';
          addToast({ type: 'warning', title: 'Cannot update quantity', description: message });
          return { ok: false, message };
        }
      }
      const result = applyChangeQuantity(requestId, newQuantity, requests, ngos);
      if (!result.ok) {
        if (result.isReservedStage && result.ngo) {
          addToast({ type: 'warning', title: 'Cannot increase quantity', description: result.message });
        }
        return { ok: false, message: result.message };
      }

      setNgos(result.nextNgos);
      setRequests(result.nextRequests);
      addToast({
        type: 'success',
        title: `Quantity updated to ${result.safeQty}`,
        description:
          result.isReservedStage && result.ngo
            ? `Reserved stock at ${result.ngo.name} updated automatically.`
            : 'Request details updated.',
      });
      return { ok: true, message: 'Updated' };
    },
    [requests, ngos, addToast, refreshFromApi]
  );

  const cancelRequest = useCallback(
    async (requestId: string) => {
      if (USE_LIVE_API) {
        try {
          await runWith404Retry(requestId, (id) => liveApi.cancelRequest(id));
          await refreshFromApi();
          addToast({
            type: 'info',
            title: `Request ${requestId} cancelled`,
            description: 'Reserved stock released if any.',
          });
        } catch (err) {
          addToast({
            type: 'error',
            title: 'Cancel failed',
            description: err instanceof Error ? err.message : 'Unable to reach SheetSetu API.',
          });
        }
        return;
      }
      const result = applyCancelRequest(requestId, requests, ngos);
      if (!result) return;

      setNgos(result.nextNgos);
      setRequests(result.nextRequests);
      addToast({
        type: 'info',
        title: `Request ${requestId} cancelled`,
        description:
          result.releaseQty > 0
            ? `${result.releaseQty} reserved units returned to available inventory.`
            : 'Request closed.',
      });
    },
    [requests, ngos, addToast, refreshFromApi]
  );

  return React.createElement(
    SheetSetuContext.Provider,
    {
      value: {
        role,
        setRole,
        language,
        setLanguage,
        ngos,
        requests,
        isLoading,
        error,
        retryLoad,
        refreshFromApi,
        simulateErrorState,
        toasts,
        addToast,
        dismissToast,
        submitNewRequest,
        approveRequest,
        declineRequest,
        updateNgoStock,
        claimTask,
        simulateRaceClaim,
        markPickedUp,
        markDelivered,
        changeRequestQuantity,
        cancelRequest,
        confirmReceived,
      },
    },
    children
  );
}

export function useSheetSetu(): SheetSetuContextValue {
  const ctx = useContext(SheetSetuContext);
  if (!ctx) {
    throw new Error('useSheetSetu must be used inside SheetSetuProvider');
  }
  return ctx;
}
