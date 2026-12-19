# SheetSetu AI — Live AWS Architecture (Member B)

Architecture diagram for the hackathon demo / write-up. Shows the **live path** used by the product.

```text
                         ┌──────────────────────────┐
                         │      Amazon Cognito      │
                         │  Roles: requester / ngo  │
                         │  volunteer / admin       │
                         └────────────┬─────────────┘
                                      │ JWT
┌──────────────────────────┐   ┌──────▼───────────────┐
│  Next.js + Tailwind UI   │──▶│  Amazon API Gateway  │
│  (AWS Amplify hosting)   │   └──────────┬───────────┘
│  Member A                │              │
└──────────────────────────┘   ┌──────────▼───────────┐
                               │     AWS Lambda       │
                               │  Business rules only │
                               │  reserve / claim /    │
                               │  status transitions  │
                               └───┬─────────────┬────┘
                                   │             │
            ┌──────────────────────▼──┐   ┌──────▼─────────────────┐
            │ Amazon Bedrock          │   │   Amazon DynamoDB      │
            │ (+ Strands tools)       │   │ Users | Organisations  │
            │ READ / SUGGEST only:    │──▶│ Resources | Requests   │
            │  • parse_request        │   │ Assignments            │
            │  • check_stock          │   │ (transactions +        │
            │  • suggest_match        │   │  conditional writes)   │
            │  • read_inventory       │   └───────────┬────────────┘
            │  • suggest_priority     │               │
            └────────────┬────────────┘               │
                         │                            │
         ┌───────────────┴──────────────┐  ┌──────────▼────────────┐
         │ Transcribe / Polly (optional)│  │ S3 verification docs  │
         │ Audio deleted after STT      │  └───────────────────────┘
         └──────────────────────────────┘
                         │
              ┌──────────▼──────────────┐
              │ EventBridge + SNS       │
              │ reminders & alerts      │
              └──────────┬──────────────┘
                         │
              ┌──────────▼──────────────┐
              │ CloudWatch + IAM        │
              │ logs & least privilege  │
              └─────────────────────────┘
```

## Data flow (vertical slice)

```text
Requester message (Hindi / Hinglish / English)
    → POST /agent/parse  (Bedrock optional → rule fallback)
    → user confirms
    → POST /requests
    → GET /matches/{id}  (verified orgs, shortage visible)
    → POST /requests/{id}/approve  (available → reserved)
    → POST /tasks/{id}/claim       (one winner; else 409)
    → POST /tasks/{id}/status in_transit
    → POST /tasks/{id}/status completed  (reserved → distributed)
    → SNS / in-memory notification
```

## Guardrails

| Rule | Enforcement |
|------|-------------|
| Agent never writes stock | Tools marked `writable: false`; write tool names → `403` |
| Humans approve allocations | NGO `approve` / `decline` endpoints |
| No double allocation | Conditional DynamoDB / memory claim + reserve checks |
| Unverified orgs hidden | Matching filters `verificationStatus === verified` |
| Privacy | No beneficiary photos/IDs; voice audio not retained |
| Safety | Demo NGOs labelled; not an emergency service — call **112** |

## IAM least privilege (deployed Lambda)

- DynamoDB CRUD only on SheetSetu_* tables
- Optional: `sns:Publish` on SheetSetu topic
- Optional: `bedrock:InvokeModel` on the chosen model ARN
- No `*` on S3 / IAM / Cognito admin from the API role

## Local vs AWS

| Mode | How |
|------|-----|
| Local (Member A) | `USE_MEMORY_STORE=true` → Express `:4000` |
| AWS | SAM `infrastructure/template.yaml` → Cognito + DynamoDB + HTTP API + Lambda |
