# Agents (Day 3–4)

## Runtime path (Node — used by API)

1. `POST /agent/parse` → `orchestrator.parseMessage`
2. If `BEDROCK_ENABLED=true` → Bedrock JSON extract (`bedrock.js`)
3. Else / on failure → rule parser (`parse.js`)
4. `POST /agent/coordinate` also calls read-only tools: match + priority

## Tools (`tools.js`) — writable: false

| Tool | Purpose |
|------|---------|
| `parse_request` | NL → structured draft |
| `check_stock` | Read org stock |
| `suggest_match` | Verified centres + shortage |
| `read_inventory` | NGO inventory snapshot |
| `suggest_priority` | Score + reason (never rejects) |

Write-like tool names are rejected with `403`.

## Python Strands scaffold

```bash
python agents/strands_orchestrator.py "हमें 40 कंबल चाहिए थटीपुर शेल्टर में"
```

Production mutations stay in Node controllers + DynamoDB rules.
