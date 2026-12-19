"""
SheetSetu AI — Day 3 Strands-style orchestrator (Python).

Guardrail: tools are READ / SUGGEST only. Stock mutations stay in Node Lambda rules.

Usage (optional, when Bedrock + strands available):
  pip install -r requirements.txt
  python agents/strands_orchestrator.py "हमें 40 कंबल चाहिए थटीपुर शेल्टर में"

Without strands-agents installed, this script still runs a local rule fallback
mirroring agents/parse.js behaviour for demos and CI.
"""

from __future__ import annotations

import json
import os
import re
import sys
from typing import Any


ITEM_PATTERNS = [
    ("blanket", [r"blanket", r"कंबल", r"कम्बल", r"kambal"]),
    ("jacket", [r"jacket", r"जैकेट"]),
    ("sweater", [r"sweater", r"स्वेटर"]),
    ("winter_kit", [r"winter\s*kit", r"विंटर\s*किट"]),
]

PLACES = [
    ("Thatipur, Gwalior", [r"thatipur", r"थटीपुर"]),
    ("Lashkar, Gwalior", [r"lashkar", r"लश्कर"]),
    ("Morar, Gwalior", [r"morar", r"मुरार"]),
    ("Gwalior Fort area", [r"gwalior\s*fort", r"fort\s*area"]),
    ("Gwalior", [r"gwalior", r"ग्वालियर"]),
]


def _find(patterns: list[str], text: str) -> bool:
    return any(re.search(p, text, re.I) for p in patterns)


def parse_request(message: str, language: str | None = None) -> dict[str, Any]:
    item = next((t for t, pats in ITEM_PATTERNS if _find(pats, message)), None)
    qty_m = re.search(r"\b(\d{1,4})\b", message)
    quantity = int(qty_m.group(1)) if qty_m else None

    location = None
    if not re.search(r"location\s*nahi|no\s+location", message, re.I):
        for label, pats in PLACES:
            if _find(pats, message):
                location = {"label": label, "city": "Gwalior"}
                break

    urgency = "medium"
    if _find([r"urgent", r"high", r"जरूरी", r"तुरंत", r"bahut thand"], message):
        urgency = "high"

    missing = []
    if not item:
        missing.append("item")
    if quantity is None or quantity <= 0:
        missing.append("quantity")
    if not location:
        missing.append("location")

    lang = language or ("hi" if re.search(r"[\u0900-\u097F]", message) else "en")

    return {
        "item": item,
        "quantity": quantity,
        "location": location,
        "urgency": urgency,
        "language": lang,
        "missing_fields": missing,
        "needs_confirmation": True,
        "parser": "strands-python-fallback",
        "writable": False,
    }


def check_stock(organisation_id: str, item_type: str | None = None) -> dict[str, Any]:
    """Read-only stub — production calls Node /inventory or DynamoDB."""
    return {
        "organisationId": organisation_id,
        "type": item_type,
        "note": "Call GET /inventory?orgId=... from Node API for live stock",
        "writable": False,
    }


def suggest_match(item: str, quantity: int, location: dict | None) -> dict[str, Any]:
    return {
        "item": item,
        "quantity": quantity,
        "location": location,
        "note": "Call GET /matches/{requestId} or Node suggest_match tool",
        "writable": False,
    }


def coordinate(message: str) -> dict[str, Any]:
    draft = parse_request(message)
    result: dict[str, Any] = {
        "agent": "sheetsetu-strands-python",
        "guardrail": "Agent suggests only. Backend rules mutate stock. Humans approve.",
        "draft": draft,
        "match": None,
        "tools": [
            "parse_request",
            "check_stock",
            "suggest_match",
            "read_inventory",
        ],
    }
    if not draft["missing_fields"]:
        result["match"] = suggest_match(
            draft["item"], draft["quantity"], draft["location"]
        )
    else:
        result["next_action"] = "Ask user for missing_fields before saving."
    return result


def try_bedrock_strands(message: str) -> dict[str, Any] | None:
    """Optional real Strands + Bedrock path when packages & credentials exist."""
    if os.getenv("BEDROCK_ENABLED", "false").lower() != "true":
        return None
    try:
        # Soft import — hackathon environments may not have strands installed
        import boto3  # noqa: F401

        # Prefer Node Bedrock path for production; Python kept for Strands demos
        return None
    except Exception:
        return None


def main() -> None:
    message = " ".join(sys.argv[1:]) or "हमें 40 कंबल चाहिए थटीपुर शेल्टर में"
    out = try_bedrock_strands(message) or coordinate(message)
    print(json.dumps(out, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
