import type {
  CreateRequestInput,
  ExtractedDraft,
  ItemType,
  MatchSuggestion,
  NgoOrganisation,
  ReliefRequest,
  RequestStatus,
  StockEntry,
  UrgencyLevel,
} from './types';
import { mockApiHandlers } from './mockApi';
import { extractFieldsFromMessage, hasExplicitUrgency } from './nlpExtractor';

const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
const AUTH_TOKEN_STORAGE_KEY = 'sheetsetu_auth_token';
const REQUEST_TIMEOUT_MS = 15000;

const RECENT_CACHE_TTL_MS = 5 * 60 * 1000;
const recentlyCreatedCache = new Map<string, { request: ReliefRequest; cachedAtMs: number }>();

function pruneExpiredCache(nowMs = Date.now()): void {
  for (const [id, entry] of recentlyCreatedCache.entries()) {
    if (nowMs - entry.cachedAtMs > RECENT_CACHE_TTL_MS) {
      recentlyCreatedCache.delete(id);
    }
  }
}

export function rememberCreatedRequest(request: ReliefRequest): void {
  pruneExpiredCache();
  recentlyCreatedCache.set(request.id, { request, cachedAtMs: Date.now() });
}

export function getRecentCreatedRequest(id: string): ReliefRequest | null {
  pruneExpiredCache();
  const entry = recentlyCreatedCache.get(id);
  return entry ? entry.request : null;
}

export function pruneRecentCreatedCache(serverRequests: ReliefRequest[]): void {
  pruneExpiredCache();
  for (const req of serverRequests) {
    recentlyCreatedCache.delete(req.id);
  }
}

const VALID_STATUSES: RequestStatus[] = [
  'SUBMITTED',
  'MATCHED',
  'APPROVED',
  'ASSIGNED',
  'IN_TRANSIT',
  'COMPLETED',
  'CANCELLED',
];

const VALID_URGENCIES: UrgencyLevel[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

const ITEM_KEYS: ItemType[] = ['blankets', 'jackets', 'sweaters', 'winter_kits'];

function normalizeStatus(raw: unknown): RequestStatus {
  const upper = String(raw ?? 'SUBMITTED').toUpperCase() as RequestStatus;
  return VALID_STATUSES.includes(upper) ? upper : 'SUBMITTED';
}

function normalizeUrgency(raw: unknown): UrgencyLevel {
  const upper = String(raw ?? 'MEDIUM').toUpperCase() as UrgencyLevel;
  return VALID_URGENCIES.includes(upper) ? upper : 'MEDIUM';
}

function normalizeDraft(raw: ExtractedDraft): ExtractedDraft {
  return {
    ...raw,
    urgency: raw.urgency ? normalizeUrgency(raw.urgency) : undefined,
  };
}

function normalizeRequest(raw: ReliefRequest): ReliefRequest {
  const status = normalizeStatus(raw.status);
  const timeline = Array.isArray(raw.timeline)
    ? raw.timeline.map((ev) => ({
        ...ev,
        status: normalizeStatus(ev.status),
      }))
    : [];
  return {
    ...raw,
    status,
    urgency: normalizeUrgency(raw.urgency),
    reservedQuantity: Number(raw.reservedQuantity ?? 0),
    quantity: Number(raw.quantity ?? 0),
    distanceKm: Number(raw.distanceKm ?? 0),
    suggestedNgoId: raw.suggestedNgoId ?? '',
    timeline,
  };
}

function normalizeStockEntry(raw?: Partial<StockEntry>): StockEntry {
  return {
    available: Number(raw?.available ?? 0),
    reserved: Number(raw?.reserved ?? 0),
    distributed: Number(raw?.distributed ?? 0),
    capacity: Number(raw?.capacity ?? 0),
  };
}

function normalizeNgo(raw: NgoOrganisation): NgoOrganisation {
  const inventory = {} as Record<ItemType, StockEntry>;
  for (const key of ITEM_KEYS) {
    inventory[key] = normalizeStockEntry(raw.inventory?.[key]);
  }
  return {
    ...raw,
    distanceKm: Number(raw.distanceKm ?? 0),
    isDemoData: true,
    inventory,
  };
}

let inMemoryAuthToken: string | null = null;

/**
 * Error thrown by API calls; preserves HTTP status code and message.
 * For HTTP 409 conflicts, `status` is 409 and `message` is "Already claimed".
 */
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/**
 * Stores or clears the bearer token in memory (e.g., after Cognito sign-in).
 */
export function setAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

/**
 * Returns the active bearer token from memory or localStorage when available.
 */
export function getAuthToken(): string | null {
  if (inMemoryAuthToken) {
    return inMemoryAuthToken;
  }
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * Attaches `Authorization: Bearer <token>` to outgoing request headers when a token is available.
 */
export function attachAuthHeader(headersInit?: HeadersInit): Headers {
  const headers = new Headers(headersInit);
  const token = getAuthToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return headers;
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = attachAuthHeader(init.headers);
  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const controller = new AbortController();
  const timeoutId =
    typeof window !== 'undefined'
      ? window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
      : setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
      signal: init.signal ?? controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError(408, 'This is taking too long. Please try again');
    }
    throw new ApiError(
      0,
      'Unable to reach SheetSetu API. Please check your connection and try again.'
    );
  } finally {
    if (typeof window !== 'undefined') {
      window.clearTimeout(timeoutId);
    } else {
      clearTimeout(timeoutId);
    }
  }

  if (response.status === 409) {
    throw new ApiError(409, 'Already claimed');
  }

  if (!response.ok) {
    let errorMessage = `Request failed with status ${response.status}`;
    try {
      const text = await response.text();
      if (text) {
        try {
          const parsed = JSON.parse(text) as { message?: string };
          errorMessage = parsed.message || text;
        } catch {
          errorMessage = text;
        }
      }
    } catch {
      // Ignore response body read failures and fall back to status message
    }
    throw new ApiError(response.status, errorMessage);
  }

  return (await response.json()) as T;
}

async function runMock<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    const maybeStatus = (err as { status?: unknown })?.status;
    if (maybeStatus === 409) {
      throw new ApiError(409, 'Already claimed');
    }
    if (typeof maybeStatus === 'number') {
      throw new ApiError(maybeStatus, err instanceof Error ? err.message : 'Mock API error');
    }
    throw err;
  }
}

/**
 * POST /agent/parse
 * Request body: `{ text: string, previous?: ExtractedDraft }`
 * Response: `ExtractedDraft` (`{ item?, quantity?, location?, urgency? }`)
 */
export async function parseMessage(
  text: string,
  previous: ExtractedDraft = {},
  options?: { missingFields?: Array<keyof ExtractedDraft> }
): Promise<ExtractedDraft> {
  const localMerged = extractFieldsFromMessage(text, previous, options);
  if (USE_MOCK) {
    return localMerged;
  }

  try {
    const raw = await apiFetch<ExtractedDraft>('/agent/parse', {
      method: 'POST',
      body: JSON.stringify({ text, previous }),
    });
    const backendDraft = normalizeDraft(raw);
    const explicitUrgency = hasExplicitUrgency(text);

    return {
      item: localMerged.item ?? backendDraft.item ?? previous.item,
      quantity: localMerged.quantity ?? backendDraft.quantity ?? previous.quantity,
      location: localMerged.location ?? backendDraft.location ?? previous.location,
      urgency: explicitUrgency
        ? (localMerged.urgency ?? backendDraft.urgency ?? previous.urgency)
        : (previous.urgency ?? localMerged.urgency),
    };
  } catch {
    return localMerged;
  }
}

/**
 * POST /requests
 * Request body: `CreateRequestInput` (`{ requesterName, rawInput?, item, quantity, location, urgency }`)
 * Response: `ReliefRequest` (created request with `status: "MATCHED"`, `suggestedNgoId`, `aiReason`, `timeline`)
 */
export async function createRequest(input: CreateRequestInput): Promise<ReliefRequest> {
  if (USE_MOCK) {
    return runMock(() => mockApiHandlers.createRequest(input));
  }
  const res = await apiFetch<ReliefRequest>('/requests', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  const normalized = normalizeRequest(res);
  rememberCreatedRequest(normalized);
  return normalized;
}

/**
 * GET /requests
 * Query params (optional): `status` (`RequestStatus`), `ngoId` (`string`)
 * Response: `ReliefRequest[]`
 */
export async function listRequests(filter?: {
  status?: RequestStatus;
  ngoId?: string;
}): Promise<ReliefRequest[]> {
  if (USE_MOCK) {
    return runMock(() => mockApiHandlers.listRequests(filter));
  }
  const params = new URLSearchParams();
  if (filter?.status) params.set('status', filter.status);
  if (filter?.ngoId) params.set('ngoId', filter.ngoId);
  const query = params.toString();
  const res = await apiFetch<ReliefRequest[]>(query ? `/requests?${query}` : '/requests', {
    method: 'GET',
  });
  const list = Array.isArray(res) ? res.map(normalizeRequest) : [];
  pruneRecentCreatedCache(list);
  return list;
}

/**
 * GET /matches/{id}
 * Path param: `id` (request ID)
 * Response: `MatchSuggestion` (`{ requestId, suggestedNgo, reason, hasShortage, available, excludedNgoIds }`)
 */
export async function getMatches(id: string): Promise<MatchSuggestion> {
  if (USE_MOCK) {
    return runMock(() => mockApiHandlers.getMatches(id));
  }
  const res = await apiFetch<MatchSuggestion>(`/matches/${encodeURIComponent(id)}`, {
    method: 'GET',
  });
  return {
    ...res,
    suggestedNgo: res.suggestedNgo ? normalizeNgo(res.suggestedNgo) : null,
  };
}

/**
 * POST /requests/{id}/approve
 * Path param: `id` (request ID)
 * Response: `ReliefRequest` (`status: "APPROVED"`, `reservedQuantity` updated)
 */
export async function approveRequest(id: string): Promise<ReliefRequest> {
  if (USE_MOCK) {
    return runMock(() => mockApiHandlers.approveRequest(id));
  }
  const res = await apiFetch<ReliefRequest>(`/requests/${encodeURIComponent(id)}/approve`, {
    method: 'POST',
  });
  return normalizeRequest(res);
}

/**
 * POST /requests/{id}/decline
 * Path param: `id` (request ID); Request body: `{ reason: string }`
 * Response: `ReliefRequest` (`status: "MATCHED"`, `reservedQuantity: 0`, `declineReason`, `declinedNgoIds`, updated `suggestedNgoId`)
 */
export async function declineRequest(id: string, reason: string): Promise<ReliefRequest> {
  if (USE_MOCK) {
    return runMock(() => mockApiHandlers.declineRequest(id, reason));
  }
  const res = await apiFetch<ReliefRequest>(`/requests/${encodeURIComponent(id)}/decline`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
  return normalizeRequest(res);
}

/**
 * POST /tasks/{id}/claim
 * Path param: `id` (request/task ID); Request body: `{ volunteerName?: string }`
 * Response: `ReliefRequest` (`status: "ASSIGNED"`, `volunteerName`); throws `{ status: 409, message: "Already claimed" }` on conflict
 */
export async function claimTask(id: string, volunteerName?: string): Promise<ReliefRequest> {
  if (USE_MOCK) {
    return runMock(() => mockApiHandlers.claimTask(id, volunteerName));
  }
  const res = await apiFetch<ReliefRequest>(`/tasks/${encodeURIComponent(id)}/claim`, {
    method: 'POST',
    body: JSON.stringify({ volunteerName }),
  });
  return normalizeRequest(res);
}

/**
 * POST /tasks/{id}/status
 * Path param: `id` (request/task ID); Request body: `{ status: "IN_TRANSIT" | "COMPLETED", note?: string }`
 * Response: `ReliefRequest` (updated `status`, `timeline`, and `reservedQuantity: 0` when `COMPLETED`)
 */
export async function updateTaskStatus(
  id: string,
  status: Extract<RequestStatus, 'IN_TRANSIT' | 'COMPLETED'>,
  note?: string
): Promise<ReliefRequest> {
  if (USE_MOCK) {
    return runMock(() => mockApiHandlers.updateTaskStatus(id, status, note));
  }
  const res = await apiFetch<ReliefRequest>(`/tasks/${encodeURIComponent(id)}/status`, {
    method: 'POST',
    body: JSON.stringify({ status, note }),
  });
  return normalizeRequest(res);
}

/**
 * PATCH /requests/{id}
 * Path param: `id` (request ID); Request body: `{ quantity: number }`
 * Response: `ReliefRequest` (updated `quantity`, `reservedQuantity` if reserved, and `timeline`)
 */
export async function updateRequestQuantity(id: string, quantity: number): Promise<ReliefRequest> {
  if (USE_MOCK) {
    return runMock(() => mockApiHandlers.updateRequestQuantity(id, quantity));
  }
  const res = await apiFetch<ReliefRequest>(`/requests/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ quantity }),
  });
  return normalizeRequest(res);
}

/**
 * POST /requests/{id}/cancel
 * Path param: `id` (request ID)
 * Response: `ReliefRequest` (`status: "CANCELLED"`, `reservedQuantity: 0`)
 */
export async function cancelRequest(id: string): Promise<ReliefRequest> {
  if (USE_MOCK) {
    return runMock(() => mockApiHandlers.cancelRequest(id));
  }
  const res = await apiFetch<ReliefRequest>(`/requests/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
  });
  return normalizeRequest(res);
}

/**
 * GET /inventory
 * Query param (optional): `ngoId` (`string`)
 * Response: `NgoOrganisation[]` (each with `id`, `name`, `area`, `distanceKm`, `inventory`)
 */
export async function getInventory(ngoId?: string): Promise<NgoOrganisation[]> {
  if (USE_MOCK) {
    return runMock(() => mockApiHandlers.getInventory(ngoId));
  }
  const query = ngoId ? `?ngoId=${encodeURIComponent(ngoId)}` : '';
  const res = await apiFetch<NgoOrganisation[]>(`/inventory${query}`, {
    method: 'GET',
  });
  return Array.isArray(res) ? res.map(normalizeNgo) : [];
}

/**
 * PUT /inventory
 * Request body: `{ ngoId: string, item: ItemType, available: number }`
 * Response: `NgoOrganisation` (updated NGO inventory record)
 */
export async function updateInventory(
  ngoId: string,
  item: ItemType,
  available: number
): Promise<NgoOrganisation> {
  if (USE_MOCK) {
    return runMock(() => mockApiHandlers.updateInventory(ngoId, item, available));
  }
  const res = await apiFetch<NgoOrganisation>('/inventory', {
    method: 'PUT',
    body: JSON.stringify({ ngoId, item, available }),
  });
  return normalizeNgo(res);
}

/**
 * GET /tasks
 * Helper to resolve a task's UUID from its `requestId` when a task endpoint returns 404.
 */
export async function findTaskIdByRequestId(requestId: string): Promise<string | null> {
  if (USE_MOCK) {
    return null;
  }
  const res = await apiFetch<{ tasks?: Array<{ id?: string; requestId?: string }> }>('/tasks', {
    method: 'GET',
  });
  const match = res.tasks?.find((t) => t.requestId === requestId);
  return match?.id ?? null;
}