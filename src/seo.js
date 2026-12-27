// Programmatic SEO landing pages, sitemap.xml, robots.txt, llms.txt & MCP discovery manifests
// Strict rule: ZERO em-dashes in user-facing copy.

export const SEO_CHECKERS = {
  "eu-vat": {
    slug: "eu-vat",
    title: "Free EU VAT Number Checker (Live VIES API + MCP) | SoupUp KYB",
    h1: "Free Live EU VAT Number Validator",
    desc: "Validate any EU VAT number live against the official European Commission VIES REST API across all 27 EU states and Northern Ireland (XI), with automatic GR-to-EL handling and outage fallback.",
    defaultTab: "tax",
    sampleId: "IE6388047V",
    sampleType: "EU_VAT",
    bullets: [
      "Real-time European Commission VIES lookup returning registered legal name and street address",
      "Automatic normalization for Greece (GR to EL), spaces, hyphens, and Northern Ireland (XI)",
      "Never misreports a member-state VIES outage as invalid (returns UNAVAILABLE + local syntax check)",
      "Available as a zero-auth Remote MCP tool (validate_tax_or_bank_id) and REST API",
    ],
  },
  gstin: {
    slug: "gstin",
    title: "Free India GSTIN Checksum & Structure Validator (MCP + API) | SoupUp KYB",
    h1: "Free India GSTIN Validator & Decoder",
    desc: "Verify any 15-character Indian GSTIN deterministically: official state/UT code, embedded 10-char PAN, taxpayer entity type, and exact Mod-36 check digit in under 1ms.",
    defaultTab: "tax",
    sampleId: "27AAACR5055K1Z7",
    sampleType: "IN_GSTIN",
    bullets: [
      "Validates all official Indian GST state and UT codes (01-38, 97, 99)",
      "Decodes embedded 10-character PAN and Income Tax entity type (Company, Individual, LLP/Firm, Trust, HUF)",
      "Verifies the exact Mod-36 Luhn check character on position 15",
      "Zero external outage risk; ready for AI invoicing agents via kyb.soupup.ai/mcp",
    ],
  },
  lei: {
    slug: "lei",
    title: "Free Global LEI Lookup & Corporate Ownership Tree (GLEIF CC0 + MCP) | SoupUp KYB",
    h1: "Free Global LEI & Corporate Entity Verifier",
    desc: "Verify any 20-character ISO 17442 LEI or search 3.54M+ global companies live via the official GLEIF CC0 Index, including active/lapsed status, legal address, and parent ownership tree.",
    defaultTab: "entity",
    sampleId: "HWUPKR0MPOU8FGXBT394",
    sampleType: "LEI",
    bullets: [
      "Local ISO 7064 Mod-97-10 check-digit verification before querying GLEIF",
      "Returns official legal name, ACTIVE/INACTIVE entity status, ISSUED/LAPSED registration status, and BIC codes",
      "Optional direct-parent and ultimate-parent corporate ownership tree resolution",
      "Backed by official CC0 GLEIF Golden Copy data with publish timestamps",
    ],
  },
  iban: {
    slug: "iban",
    title: "Free IBAN Validator & Checksum Checker (86 Countries + MCP) | SoupUp KYB",
    h1: "Free ISO 13616 IBAN Checksum Validator",
    desc: "Validate bank IBAN numbers across 86 countries using exact per-country ISO 13616 length rules and Mod-97-10 check digits before initiating cross-border payouts.",
    defaultTab: "tax",
    sampleId: "DE89370400440532013000",
    sampleType: "IBAN",
    bullets: [
      "Exact ISO 13616 country-specific length enforcement across 86 countries",
      "ISO 7064 Mod-97-10 mathematical checksum validation in under 1ms",
      "Extracts country code, check digits, and formatted 4-character display groups",
      "Built for autonomous AP and payout agents via kyb.soupup.ai/mcp",
    ],
  },
  sanctions: {
    slug: "sanctions",
    title: "Free OFAC, UN & EU Sanctions Screening API & MCP | SoupUp KYB",
    h1: "Free Triple-Jurisdiction Sanctions Screener",
    desc: "Screen any company or individual against unified official US OFAC (SDN + Non-SDN + Aliases), UN Security Council Consolidated List, and EU Financial Sanctions in under 20ms.",
    defaultTab: "sanctions",
    sampleId: "BANCO NACIONAL DE CUBA",
    sampleType: "SANCTIONS",
    bullets: [
      "Screens US OFAC SDN, OFAC Aliases, OFAC Consolidated Non-SDN, UN Security Council, and EU FSF",
      "Legal-suffix normalization (LLC, Ltd, Inc, GmbH, SA) and diacritic folding",
      "Tiered scoring (FAIL >= 0.92, REVIEW 0.82-0.91, PASS < 0.82) to suppress single-word false positives",
      "Every response includes exact list IDs, sanctions programs, and dataset as_of timestamps",
    ],
  },
  ein: {
    slug: "ein",
    title: "Free US EIN Format Validator & SEC EDGAR Lookup (MCP + API) | SoupUp KYB",
    h1: "Free US EIN Prefix & SEC EDGAR Verifier",
    desc: "Validate 9-digit US Employer Identification Numbers against the official IRS valid campus prefix table, and cross-check US public companies directly via SEC EDGAR.",
    defaultTab: "tax",
    sampleId: "94-2404110",
    sampleType: "US_EIN",
    bullets: [
      "Checks exact 9-digit structure against all assigned IRS campus prefixes",
      "Rejects impossible/unassigned IRS prefixes (00, 07, 08, 09, 17-19, 28-29, 49, 69, 70, 78-79, 89, 96-97)",
      "Cross-check US public issuers via SEC EDGAR to pull live official EIN, CIK, SIC industry, and state",
      "Zero auth required for single checks via REST or Remote MCP",
    ],
  },
  cin: {
    slug: "cin",
    title: "Free India MCA CIN Decoder & Corporate ID Validator (MCP + API) | SoupUp KYB",
    h1: "Free India MCA CIN Validator & Decoder",
    desc: "Validate and decode any 21-character Indian Ministry of Corporate Affairs CIN: listing status, NIC industry code, state of registration, incorporation year, and company class.",
    defaultTab: "tax",
    sampleId: "L17110MH1973PLC019786",
    sampleType: "IN_CIN",
    bullets: [
      "Decodes Listed vs Unlisted status, 5-digit NIC industry classification, and state of incorporation",
      "Identifies company class (Private Limited PTC, Public Limited PLC, OPC, Section 8 NPL, Foreign FTC)",
      "Validates incorporation year bounds and ROC registration structure",
      "Works identically via web checker, REST API, and Remote MCP",
    ],
  },
};

export function renderRobotsTxt() {
  return `User-agent: *
Allow: /
Disallow: /__cache/

Sitemap: https://kyb.soupup.ai/sitemap.xml
`;
}

export function renderSitemapXml() {
  const today = new Date().toISOString().slice(0, 10);
  const paths = ["/", ...Object.keys(SEO_CHECKERS).map((s) => `/check/${s}`)];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths
  .map(
    (p) => `  <url>
    <loc>https://kyb.soupup.ai${p}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${p === "/" ? "1.0" : "0.9"}</priority>
  </url>`
  )
  .join("\n")}
</urlset>`;
}

export function renderLlmsTxt(meta) {
  const totalSanctions = meta?.sanctions_total ? meta.sanctions_total.toLocaleString() : "25,000+";
  const secCount = meta?.sec_issuers ? meta.sec_issuers.toLocaleString() : "10,000+";
  return `# SoupUp KYB (kyb.soupup.ai)

Deterministic Global KYB, Corporate Entity, Tax ID, Bank ID & Sanctions Verification MCP Server and REST API.

## Remote MCP Endpoint (Zero Auth for Single Lookups)
- Streamable HTTP Endpoint: https://kyb.soupup.ai/mcp
- Discovery Manifest: https://kyb.soupup.ai/.well-known/mcp.json
- Protocol Version: 2025-11-25

## 5 Lean MCP Tools (< 1,800 tokens total)
1. verify_company_kyb: One-shot vendor pre-flight KYB check (GLEIF + SEC EDGAR + Tax ID/EU VIES + IBAN + OFAC/UN/EU Sanctions -> PASS/REVIEW/FAIL/UNAVAILABLE + audit receipt_id)
2. verify_legal_entity: Live GLEIF LEI lookup (CC0, 3.54M+ entities + optional direct/ultimate parent ownership) & US SEC EDGAR (live official EIN, CIK, SIC)
3. validate_tax_or_bank_id: Live EU Commission VIES VAT check + deterministic validators for India GSTIN (Mod-36), PAN, CIN, IFSC, IBAN (86 countries), LEI, US EIN, UK VAT, AU ABN, SG UEN
4. screen_sanctions: Screen names against ${totalSanctions} unified US OFAC (SDN + Non-SDN + Aliases), UN Security Council, and EU Financial Sanctions records
5. batch_verify_vendors: Validate up to 5 vendors free (up to 50 with SoupUp Pro API key) in one call

## Primary Official Sources
- GLEIF Global LEI Index (CC0): https://api.gleif.org/
- European Commission VIES REST API: https://ec.europa.eu/taxation_customs/vies/
- US SEC EDGAR (${secCount} public issuers): https://www.sec.gov/edgar/
- US Treasury OFAC SDN & Non-SDN Lists: https://sanctionslist.ofac.treas.gov/
- UN Security Council Consolidated List: https://main.un.org/securitycouncil/en/content/un-sc-consolidated-list
- EU Consolidated Financial Sanctions (FSF): https://webgate.ec.europa.eu/fsd/fsf

## REST API Endpoints
- POST https://kyb.soupup.ai/v1/kyb
- POST https://kyb.soupup.ai/v1/entity
- POST https://kyb.soupup.ai/v1/validate
- POST https://kyb.soupup.ai/v1/sanctions
- POST https://kyb.soupup.ai/v1/batch
- GET  https://kyb.soupup.ai/v1/meta
`;
}

export function renderWellKnownMcp(tools) {
  return {
    name: "soupup-kyb",
    title: "SoupUp Global KYB, Tax ID & Sanctions Verification MCP",
    version: "1.0.0",
    description:
      "Deterministic B2B vendor & entity verification backed by official GLEIF LEI (CC0), EU Commission VIES live VAT, US SEC EDGAR, US OFAC + UNSC + EU Sanctions, and multi-country tax/bank checksum validators.",
    homepage: "https://kyb.soupup.ai",
    mcp_endpoint: "https://kyb.soupup.ai/mcp",
    transport: "streamable-http",
    protocol_version: "2025-11-25",
    authentication: {
      required: false,
      optional_bearer_for_batch: "https://pay.soupup.ai",
    },
    tools: tools.map((t) => ({ name: t.name, description: t.description })),
  };
}
