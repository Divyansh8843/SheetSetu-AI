# SheetSetu AI — Backend (Member B)

Complete Day **17–20 Dec** backend for AWS Winter Hacks 2026.

**Member A** (frontend) points at:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000
```

## Quick start

```bash
cd backend
npm install
npm run dev          # http://localhost:4000
npm test             # flow + Hindi parse report
```

Reset demo data: `POST /demo/reset`

## What was delivered

| Day | Deliverable | Status |
|-----|-------------|--------|
| 17 | Cognito/DynamoDB schema, API contract, seed, local mocks | Done |
| 18 | Reserve / approve / decline / claim `409` / deliver / shortage | Done |
| 19 | Orchestrator + read-only tools, priority reasons, SNS log, Hindi tests | Done |
| 20 | Full test list, architecture diagram, IAM/setup README | Done |

## API contract

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/agent/parse` | Message → draft + `missing_fields` |
| `POST` | `/agent/coordinate` | Parse + match + priority (suggest only) |
| `GET/POST` | `/agent/tools` | List / invoke read-only tools |
| `POST` | `/requests` | Save confirmed request |
| `GET` | `/requests` | List by status / role |
| `GET` | `/matches/:requestId` | Centres + shortage + priority |
| `POST` | `/requests/:id/approve` | Reserve stock, open task, notify |
| `POST` | `/requests/:id/decline` | Back to matching |
| `POST` | `/requests/:id/cancel` | Release reserved stock |
| `PATCH` | `/requests/:id` | Mid-route `newQuantity` |
| `POST` | `/tasks/:id/claim` | `200` or `409 already claimed` |
| `POST` | `/tasks/:id/status` | `in_transit` \| `completed` \| `cancelled` |
| `GET/PUT` | `/inventory` | NGO stock |
| `GET` | `/admin/overview` | Requests, stock, unmet, duplicates |
| `GET` | `/admin/priorities` | Ranked suggestions with reasons |
| `GET` | `/admin/notifications` | Notification inbox |
| `POST` | `/voice/transcribe` | Voice stub (textFallback demo) |
| `POST` | `/voice/speak` | Polly stub |

### Status names (frozen with Member A)

**Request:** `submitted` → `matched` → `approved` → `assigned` → `in_transit` → `completed` \| `cancelled`

**Task:** `open` → `claimed` → `in_transit` → `completed` (volunteer cancel → `open`)

## Agent guardrail

- Tools: `parse_request`, `check_stock`, `suggest_match`, `read_inventory`, `suggest_priority`
- All tools return `writable: false`
- Unknown/write tool names → `403`
- Stock changes only in controllers (approve / claim / status / patch)
- `BEDROCK_ENABLED=true` uses Bedrock JSON parse; otherwise rule-based fallback (Day 3 risk plan)
- Python Strands scaffold: `agents/strands_orchestrator.py`

## Seed (Gwalior DEMO)

- WarmHands: 100 blankets, 50 jackets, 30 sweaters, 20 winter kits
- Asha: 30 blankets, 25 jackets (shortage demos)
- Unverified org excluded from matches
- 10 Hindi/Hinglish messages in `data/seed.json`

```bash
npm run test:hindi   # writes data/hindi-parse-report.json for write-up
```

## AWS deploy

```bash
cd backend/infrastructure
sam build
sam deploy --guided
# Copy ApiUrl, UserPoolId, UserPoolClientId, SnsTopicArn → frontend/.env.local
```

Or tables only:

```bash
# .env: USE_MEMORY_STORE=false + AWS credentials
npm run create-tables
npm run seed
```

### IAM least privilege

Lambda role: DynamoDB CRUD on SheetSetu_* tables + optional `sns:Publish` on SheetSetuAlerts. No wildcard admin.

### Cognito demo users

| Email | `custom:role` |
|-------|----------------|
| requester@demo.sheetsetu | requester |
| ngo@demo.sheetsetu | ngo |
| volunteer@demo.sheetsetu | volunteer |
| admin@demo.sheetsetu | admin |

## Architecture

See [`docs/architecture.md`](../docs/architecture.md).

## Safety

Demo NGOs labelled **(DEMO)**. Not an emergency service — call **112**. No secrets in repo (`.env` gitignored).
