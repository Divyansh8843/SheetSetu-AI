# SheetSetu AI — API Contract

This document defines the HTTP contract implemented by [`src/lib/api.ts`](src/lib/api.ts) and typed in [`src/lib/types.ts`](src/lib/types.ts).

- **Base URL**: `import.meta.env.VITE_API_BASE_URL` (trailing slashes stripped). When `import.meta.env.VITE_USE_MOCK === "true"`, calls are handled in-memory by `src/lib/mockApi.ts` and `src/lib/nlpExtractor.ts`.
- **Authentication**: When a bearer token is available (`setAuthToken` / `localStorage["sheetsetu_auth_token"]`), `apiFetch` attaches:
  ```http
  Authorization: Bearer <token>
  ```
- **Content Type**: Requests with a body send `Content-Type: application/json`.
- **Error Format**: Non-2xx responses throw `ApiError` (`{ status: number, message: string }`). Any `409` response throws `{ status: 409, message: "Already claimed" }`. Other errors parse `{ message?: string }` from JSON (falling back to plain text or `"Request failed with status <code>"`).

---

## Request Statuses (`RequestStatus`)

Requests use these exact 7 statuses everywhere:

1. `SUBMITTED` — Initial request logged.
2. `MATCHED` — Matched to a suggested NGO (or returned to matching after an NGO decline).
3. `APPROVED` — NGO coordinator verified and reserved stock.
4. `ASSIGNED` — Volunteer claimed the pickup/delivery task.
5. `IN_TRANSIT` — Volunteer picked up items and is en route.
6. `COMPLETED` — Delivered and confirmed; reserved stock moved to distributed.
7. `CANCELLED` — Cancelled by requester (only requester cancellation sets `CANCELLED`).

---

## Shared Types (`src/lib/types.ts`)

- `ItemType`: `"blankets" | "jackets" | "sweaters" | "winter_kits"`
- `UrgencyLevel`: `"LOW" | "MEDIUM" | "HIGH" | "CRITICAL"`
- `ExtractedDraft`: `{ item?: ItemType, quantity?: number, location?: string, urgency?: UrgencyLevel }`
- `CreateRequestInput`: `{ requesterName: string, rawInput?: string, item: ItemType, quantity: number, location: string, urgency: UrgencyLevel }`
- `TimelineEvent`: `{ status: RequestStatus, timestamp: string, note: string }`
- `ReliefRequest`: `{ id, requesterName, rawInput?, item, quantity, reservedQuantity, location, urgency, status, suggestedNgoId, declinedNgoIds?, declineReason?, aiReason, distanceKm, volunteerName?, createdAt, updatedAt, timeline }`
- `StockEntry`: `{ available: number, reserved: number, distributed: number, capacity: number }`
- `NgoOrganisation`: `{ id, name, area, distanceKm, isDemoData: true, inventory: Record<ItemType, StockEntry> }`
- `MatchSuggestion`: `{ requestId, suggestedNgo: NgoOrganisation | null, reason, hasShortage, available, excludedNgoIds: string[] }`

---

## Endpoints (12 Functions in `src/lib/api.ts`)

### 1. `parseMessage(text, previous?)`
- **HTTP Method**: `POST`
- **Path**: `/agent/parse`
- **Request Body**:
  ```json
  {
    "text": "Hume 40 kambal chahiye Gwalior shelter ke liye",
    "previous": {}
  }
  ```
- **Success Response (`200 OK`)**: `ExtractedDraft`
  ```json
  {
    "item": "blankets",
    "quantity": 40,
    "location": "Gwalior shelter",
    "urgency": "HIGH"
  }
  ```
- **Error Cases**:
  - `400 Bad Request`: Missing or invalid `text` / `previous` payload.
  - `401 Unauthorized` / `403 Forbidden`: Missing or invalid bearer token when auth is enforced.
  - `500 Internal Server Error` / `502 Bad Gateway`: NLP/agent parsing failure.

---

### 2. `createRequest(input)`
- **HTTP Method**: `POST`
- **Path**: `/requests`
- **Request Body**: `CreateRequestInput`
  ```json
  {
    "requesterName": "Ramesh Sharma",
    "rawInput": "Hume 40 kambal chahiye Gwalior shelter ke liye",
    "item": "blankets",
    "quantity": 40,
    "location": "Gwalior Railway Station Shelter",
    "urgency": "CRITICAL"
  }
  ```
- **Success Response (`200 OK` / `201 Created`)**: `ReliefRequest` (created with `status: "MATCHED"`, `reservedQuantity: 0`, `suggestedNgoId`, `aiReason`, `distanceKm`, and `timeline` containing `SUBMITTED` and `MATCHED` events).
- **Error Cases**:
  - `400 Bad Request`: Validation error (invalid `item`, `quantity <= 0`, missing `location`, or invalid `urgency`).
  - `401 Unauthorized` / `403 Forbidden`: Missing or invalid bearer token.
  - `500 Internal Server Error`: Persistence or matching failure.

---

### 3. `listRequests(filter?)`
- **HTTP Method**: `GET`
- **Path**: `/requests`
  - Optional query params: `?status=<RequestStatus>&ngoId=<string>`
- **Request Body**: None
- **Success Response (`200 OK`)**: `ReliefRequest[]`
- **Error Cases**:
  - `400 Bad Request`: Invalid `status` query value.
  - `401 Unauthorized` / `403 Forbidden`: Missing or invalid bearer token.
  - `500 Internal Server Error`: Database query failure.

---

### 4. `getMatches(id)`
- **HTTP Method**: `GET`
- **Path**: `/matches/{id}` (`id` is URL-encoded request ID)
- **Request Body**: None
- **Success Response (`200 OK`)**: `MatchSuggestion`
  ```json
  {
    "requestId": "REQ-101",
    "suggestedNgo": { "id": "ngo-gwalior-relief", "name": "Gwalior Relief Trust", "..." : "..." },
    "reason": "Chosen because it has 100 blankets in stock, 4 km away",
    "hasShortage": false,
    "available": 100,
    "excludedNgoIds": []
  }
  ```
  - If all partner NGOs have declined (`excludedNgoIds` covers all NGOs), `suggestedNgo` is `null` and `hasShortage` is `true`.
- **Error Cases**:
  - `404 Not Found`: Request `id` does not exist.
  - `401 Unauthorized` / `403 Forbidden`: Missing or invalid bearer token.
  - `500 Internal Server Error`: Matching failure.

---

### 5. `approveRequest(id)`
- **HTTP Method**: `POST`
- **Path**: `/requests/{id}/approve` (`id` is URL-encoded request ID)
- **Request Body**: None
- **Success Response (`200 OK`)**: `ReliefRequest` (`status: "APPROVED"`, `reservedQuantity` set to `min(available, quantity)`, NGO inventory `available` decremented and `reserved` incremented, `APPROVED` event appended to `timeline`).
- **Error Cases**:
  - `404 Not Found`: Request `id` or suggested NGO not found.
  - `409 Conflict`: Throws `{ status: 409, message: "Already claimed" }` in `apiFetch` on any HTTP `409` (e.g., concurrent approval/state conflict or 0 units available).
  - `400 Bad Request`: Request is not in an approvable state.
  - `401 Unauthorized` / `403 Forbidden`: Missing or invalid bearer token.

---

### 6. `declineRequest(id, reason)`
- **HTTP Method**: `POST`
- **Path**: `/requests/{id}/decline` (`id` is URL-encoded request ID)
- **Request Body**:
  ```json
  {
    "reason": "Insufficient stock for immediate dispatch"
  }
  ```
- **Success Response (`200 OK`)**: `ReliefRequest`
  - `status` returns to `"MATCHED"` (never `"CANCELLED"`).
  - Any `reservedQuantity` is released back to the declining NGO's `available` stock and `reservedQuantity` is reset to `0`.
  - Any uncompleted volunteer assignment (`volunteerName`) is cleared.
  - `declineReason` is saved, the declining NGO ID is added to `declinedNgoIds`, and `suggestedNgoId` / `aiReason` / `distanceKm` are updated to the next eligible NGO (or `""` if none remain).
- **Error Cases**:
  - `404 Not Found`: Request `id` not found, or already finalized (`COMPLETED` / `CANCELLED`).
  - `400 Bad Request`: Missing or invalid request body.
  - `401 Unauthorized` / `403 Forbidden`: Missing or invalid bearer token.

---

### 7. `claimTask(id, volunteerName?)`
- **HTTP Method**: `POST`
- **Path**: `/tasks/{id}/claim` (`id` is URL-encoded request/task ID)
- **Request Body**:
  ```json
  {
    "volunteerName": "You (Volunteer)"
  }
  ```
- **Success Response (`200 OK`)**: `ReliefRequest` (`status: "ASSIGNED"`, `volunteerName` set, `ASSIGNED` event appended to `timeline`).
- **Error Cases**:
  - **`409 Conflict` (Required Rule)**: If the task has already been claimed or is not in `APPROVED` state, the server returns `409` and `claimTask` throws:
    ```json
    { "status": 409, "message": "Already claimed" }
    ```
  - `404 Not Found`: Task `id` does not exist.
  - `401 Unauthorized` / `403 Forbidden`: Missing or invalid bearer token.

---

### 8. `updateTaskStatus(id, status, note?)`
- **HTTP Method**: `POST`
- **Path**: `/tasks/{id}/status` (`id` is URL-encoded request/task ID)
- **Request Body**:
  ```json
  {
    "status": "IN_TRANSIT",
    "note": "Picked up from NGO centre and en route to drop-off"
  }
  ```
  - `status` must be `"IN_TRANSIT"` or `"COMPLETED"`.
- **Success Response (`200 OK`)**: `ReliefRequest`
  - When `"IN_TRANSIT"`: `status` becomes `"IN_TRANSIT"`, `IN_TRANSIT` event appended to `timeline`.
  - When `"COMPLETED"`: `status` becomes `"COMPLETED"`, `reservedQuantity` becomes `0`, NGO inventory moves `reserved` units to `distributed`, and `COMPLETED` event appended to `timeline`.
- **Error Cases**:
  - `400 Bad Request`: Invalid `status` value.
  - `404 Not Found`: Task `id` not found, not in `ASSIGNED` state (for `IN_TRANSIT`), or already finalized (`COMPLETED` / `CANCELLED`).
  - `401 Unauthorized` / `403 Forbidden`: Missing or invalid bearer token.

---

### 9. `updateRequestQuantity(id, quantity)`
- **HTTP Method**: `PATCH`
- **Path**: `/requests/{id}` (`id` is URL-encoded request ID)
- **Request Body**:
  ```json
  {
    "quantity": 25
  }
  ```
- **Success Response (`200 OK`)**: `ReliefRequest` (`quantity` updated; if in `APPROVED`, `ASSIGNED`, or `IN_TRANSIT`, `reservedQuantity` and NGO `available`/`reserved` stock are adjusted by the delta).
- **Error Cases**:
  - `400 Bad Request`: Requested quantity exceeds available + currently reserved stock at the NGO, or quantity is out of range (`1`–`500`).
  - `404 Not Found`: Request `id` or assigned NGO not found.
  - `401 Unauthorized` / `403 Forbidden`: Missing or invalid bearer token.

---

### 10. `cancelRequest(id)`
- **HTTP Method**: `POST`
- **Path**: `/requests/{id}/cancel` (`id` is URL-encoded request ID)
- **Request Body**: None
- **Success Response (`200 OK`)**: `ReliefRequest` (`status: "CANCELLED"`, `reservedQuantity: 0`, any reserved stock returned to the NGO's `available` inventory, `CANCELLED` event appended to `timeline`).
- **Error Cases**:
  - `404 Not Found`: Request `id` not found or already finalized (`COMPLETED` / `CANCELLED`).
  - `401 Unauthorized` / `403 Forbidden`: Missing or invalid bearer token.

---

### 11. `getInventory(ngoId?)`
- **HTTP Method**: `GET`
- **Path**: `/inventory`
  - Optional query param: `?ngoId=<string>`
- **Request Body**: None
- **Success Response (`200 OK`)**: `NgoOrganisation[]`
- **Error Cases**:
  - `401 Unauthorized` / `403 Forbidden`: Missing or invalid bearer token.
  - `500 Internal Server Error`: Inventory read failure.

---

### 12. `updateInventory(ngoId, item, available)`
- **HTTP Method**: `PUT`
- **Path**: `/inventory`
- **Request Body**:
  ```json
  {
    "ngoId": "ngo-gwalior-relief",
    "item": "blankets",
    "available": 120
  }
  ```
- **Success Response (`200 OK`)**: `NgoOrganisation` (updated inventory record with `available` clamped to `0`–`2000` and `capacity` expanded if `available + reserved > capacity`).
- **Error Cases**:
  - `400 Bad Request`: Invalid `item` or `available` value.
  - `404 Not Found`: `ngoId` does not exist.
  - `401 Unauthorized` / `403 Forbidden`: Missing or invalid bearer token.
