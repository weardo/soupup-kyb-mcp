# SoupUp KYB (`kyb.soupup.ai`) — Global Company, Tax ID & Sanctions Verification MCP

Deterministic B2B verification for AI agents and finance/compliance teams backed directly by official primary registries — zero web scraping, zero third-party keys, zero D1 full-table scans.

## Remote MCP Endpoint (Zero Auth for Single Lookups)

- **Streamable HTTP Endpoint:** `https://kyb.soupup.ai/mcp` (MCP `2025-11-25`)
- **Discovery Manifest:** `https://kyb.soupup.ai/.well-known/mcp.json`
- **Web Verifier:** `https://kyb.soupup.ai/`

```json
{
  "mcpServers": {
    "soupup-kyb": {
      "url": "https://kyb.soupup.ai/mcp"
    }
  }
}
```

## 5 Lean Tools (~1,155 Context Tokens)

| Tool | Description |
|---|---|
| `verify_company_kyb` | One-shot vendor pre-flight KYB check (GLEIF + SEC EDGAR + Tax ID/EU VIES + IBAN + OFAC/UN/EU Sanctions -> `PASS`/`REVIEW`/`FAIL`/`UNAVAILABLE` + SHA-256 `receipt_id`). |
| `verify_legal_entity` | Live GLEIF Global LEI lookup (CC0, 3.54M+ entities + optional direct/ultimate parent ownership) & US SEC EDGAR (live official IRS EIN, CIK, SIC). |
| `validate_tax_or_bank_id` | Live European Commission VIES VAT lookup (27 EU states + `XI`, graceful `UNAVAILABLE` fallback on member-state outages) + deterministic checksums for India GSTIN (Mod-36), PAN, CIN, IFSC, IBAN (86 countries), LEI (Mod-97), US EIN, UK VAT, AU ABN (Mod-89), and SG UEN. |
| `screen_sanctions` | Sub-20ms sharded screening across 29,000+ unified US OFAC (SDN + Non-SDN + Aliases), UN Security Council Consolidated List, and EU Financial Sanctions records. |
| `batch_verify_vendors` | Bulk vendor verification in one call (up to 5 vendors free; up to 50/call with a SoupUp API key via `Authorization: Bearer <key>`). |

## REST API

- `POST https://kyb.soupup.ai/v1/kyb`
- `POST https://kyb.soupup.ai/v1/entity`
- `POST https://kyb.soupup.ai/v1/validate`
- `POST https://kyb.soupup.ai/v1/sanctions`
- `POST https://kyb.soupup.ai/v1/batch`
- `GET  https://kyb.soupup.ai/v1/meta`

## Weekly Automated Dataset Sync

Datasets (`shards/s_*.json`, `sanctions-index.json`, `sec-tickers.json`, `meta.json`) are synced from official primary sources into Cloudflare R2 via `python3 scripts/sync-datasets.py --upload` (and weekly via `.github/workflows/sync-datasets.yml`).

## Compliance Notice

Informational primary-source lookup only; not legal or formal AML/KYC certification. Every response includes official primary sources, `as_of` timestamps, and a deterministic `receipt_id`.
