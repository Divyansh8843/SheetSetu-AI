import type {
  CreateRequestInput,
  ExtractedDraft,
  ItemType,
  MatchSuggestion,
  NgoOrganisation,
  ReliefRequest,
  RequestStatus,
} from './types';
import { mockApiHandlers } from './mockApi';
import { extractFieldsFromMessage } from './nlpExtractor';

const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
const AUTH_TOKEN_STORAGE_KEY = 'sheetsetu_auth_token';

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

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  });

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
  previous: ExtractedDraft = {}
): Promise<ExtractedDraft> {
  if (USE_MOCK) {
    return extractFieldsFromMessage(text, previous);
  }
  return apiFetch<ExtractedDraft>('/agent/parse', {
    method: 'POST',
    body: JSON.stringify({ text, previous }),
  });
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
  return apiFetch<ReliefRequest>('/requests', {
    method: 'POST',
    body: JSON.stringify(input),
  });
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
  return apiFetch<ReliefRequest[]>(query ? `/requests?${query}` : '/requests', {
    method: 'GET',
  });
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
  return apiFetch<MatchSuggestion>(`/matches/${encodeURIComponent(id)}`, {
    method: 'GET',
  });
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
  return apiFetch<ReliefRequest>(`/requests/${encodeURIComponent(id)}/approve`, {
    method: 'POST',
  });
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
  return apiFetch<ReliefRequest>(`/requests/${encodeURIComponent(id)}/decline`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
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
  return apiFetch<ReliefRequest>(`/tasks/${encodeURIComponent(id)}/claim`, {
    method: 'POST',
    body: JSON.stringify({ volunteerName }),
  });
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
  return apiFetch<ReliefRequest>(`/tasks/${encodeURIComponent(id)}/status`, {
    method: 'POST',
    body: JSON.stringify({ status, note }),
  });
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
  return apiFetch<ReliefRequest>(`/requests/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ quantity }),
  });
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
  return apiFetch<ReliefRequest>(`/requests/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
  });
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
  return apiFetch<NgoOrganisation[]>(`/inventory${query}`, {
    method: 'GET',
  });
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
  return apiFetch<NgoOrganisation>('/inventory', {
    method: 'PUT',
    body: JSON.stringify({ ngoId, item, available }),
  });
}
