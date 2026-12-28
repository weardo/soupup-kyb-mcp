// Lean 5-Tool Remote MCP Server (Streamable HTTP POST /mcp, spec 2025-11-25)
// Total tools/list footprint kept strictly under ~1,800 tokens for agent context efficiency.

import {
  runBatchVerifyVendors,
  runScreenSanctions,
  runValidateTaxOrBankId,
  runVerifyCompanyKyb,
  runVerifyLegalEntity,
} from "./engine.js";

export const MCP_PROTOCOL_VERSION = "2025-11-25";

export const SERVER_INFO = {
  name: "soupup-kyb",
  version: "1.0.0",
  title: "SoupUp Global KYB, Tax ID & Sanctions Verification MCP",
  description:
    "Deterministic B2B vendor & entity verification backed by official primary registries: GLEIF LEI (CC0), EU Commission VIES live VAT, US SEC EDGAR (EIN/CIK), US OFAC + UNSC + EU Financial Sanctions, plus local checksums for India GSTIN/PAN/CIN/IFSC, IBAN (86 countries), US EIN, UK VAT, AU ABN, and SG UEN.",
};

export const MCP_TOOLS = [
  {
    name: "verify_company_kyb",
    description:
      "One-shot B2B vendor pre-flight KYB check. Runs GLEIF/SEC entity lookup, Tax ID (live EU VIES or local checksums), IBAN validation, and US OFAC + UNSC + EU sanctions screening in parallel. Returns deterministic verdict (PASS/REVIEW/FAIL/UNAVAILABLE), risk flags, sources, and audit receipt_id.",
    inputSchema: {
      type: "object",
      properties: {
        company_name: { type: "string", description: "Legal company name (e.g. 'Apple Inc.', 'Google Ireland Limited')" },
        lei: { type: "string", description: "Optional 20-char ISO 17442 LEI" },
        tax_id: { type: "string", description: "Optional EU VAT (IE6388047V), India GSTIN/PAN/CIN, US EIN, UK VAT, AU ABN, or SG UEN" },
        tax_id_type: { type: "string", description: "Optional override: AUTO, EU_VAT, IN_GSTIN, IN_PAN, IN_CIN, US_EIN, GB_VAT, AU_ABN, SG_UEN" },
        iban: { type: "string", description: "Optional IBAN bank account number for ISO 13616 Mod-97 checksum check" },
        country: { type: "string", description: "Optional 2-letter ISO country code (e.g. US, IE, DE, IN, GB)" },
        ticker: { type: "string", description: "Optional US stock ticker (e.g. AAPL) for SEC EDGAR EIN lookup" },
        include_ownership: { type: "boolean", description: "Fetch GLEIF direct & ultimate parent companies (default false)" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "verify_legal_entity",
    description:
      "Verify a corporate legal entity via the official GLEIF Global LEI Index (CC0, 3.5M+ entities, active/lapsed status, addresses, optional parent ownership tree) and US SEC EDGAR (official IRS EIN, CIK, SIC industry, state).",
    inputSchema: {
      type: "object",
      properties: {
        lei: { type: "string", description: "20-character ISO 17442 Legal Entity Identifier" },
        company_name: { type: "string", description: "Legal company name to search in GLEIF and SEC EDGAR" },
        ticker: { type: "string", description: "US stock ticker (e.g. AAPL, MSFT)" },
        cik: { type: "string", description: "US SEC Central Index Key (10 digits)" },
        country: { type: "string", description: "Optional 2-letter ISO country filter" },
        include_ownership: { type: "boolean", description: "Include GLEIF direct_parent and ultimate_parent records" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "validate_tax_or_bank_id",
    description:
      "Validate and decode business tax or bank IDs. Runs LIVE EU Commission VIES check for EU VATs (with graceful UNAVAILABLE fallback on member-state outages), plus deterministic checksum & metadata validation for India GSTIN (Mod-36), PAN, CIN, IFSC, IBAN (86 countries), LEI, US EIN, UK VAT, AU ABN, and SG UEN.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "The tax ID, LEI, or IBAN string to validate" },
        id_type: {
          type: "string",
          enum: ["AUTO", "EU_VAT", "IN_GSTIN", "IN_PAN", "IN_CIN", "IN_IFSC", "IBAN", "LEI", "US_EIN", "GB_VAT", "AU_ABN", "SG_UEN"],
          description: "ID type (default AUTO)",
        },
        country: { type: "string", description: "Optional 2-letter ISO country hint (e.g. IE, DE, IN, US)" },
        live_vies: { type: "boolean", description: "Query live EU VIES registry for EU VATs (default true)" },
      },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "screen_sanctions",
    description:
      "Screen a company or individual against unified official US OFAC (SDN + Non-SDN + Aliases), UN Security Council Consolidated List, and EU Financial Sanctions Files. Returns PASS, REVIEW (fuzzy hit), or FAIL (high-confidence hit) with exact list IDs and programs.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Company or individual name to screen" },
        entity_type: { type: "string", enum: ["any", "entity", "individual", "vessel", "aircraft"], description: "Filter by target type (default any)" },
        min_score: { type: "number", description: "Match threshold 0.70-1.00 (default 0.82; >=0.92 triggers FAIL)" },
        max_results: { type: "integer", description: "Max matches to return (1-25, default 10)" },
      },
      required: ["query"],
      additionalProperties: false,
    },
  },
  {
    name: "batch_verify_vendors",
    description:
      "Run full KYB verification (entity + tax ID + IBAN + sanctions) across a list of vendors in one call. Free tier: up to 5 vendors/call. Pro API key (Authorization: Bearer <key>): up to 50 vendors/call.",
    inputSchema: {
      type: "object",
      properties: {
        vendors: {
          type: "array",
          description: "Array of vendor objects ({ company_name?, lei?, tax_id?, tax_id_type?, iban?, country? })",
          items: {
            type: "object",
            properties: {
              company_name: { type: "string" },
              lei: { type: "string" },
              tax_id: { type: "string" },
              tax_id_type: { type: "string" },
              iban: { type: "string" },
              country: { type: "string" },
            },
          },
        },
      },
      required: ["vendors"],
      additionalProperties: false,
    },
  },
];

async function checkApiKeyIsPro(env, request) {
  const auth = request.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ") || !env.PAY) return false;
  try {
    const res = await env.PAY.fetch("https://pay.soupup.ai/v1/auth/verify", {
      method: "POST",
      headers: { Authorization: auth, "Content-Type": "application/json" },
      body: JSON.stringify({ product: "kyb" }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    return Boolean(data?.ok && (data.tier === "pro" || data.credits > 0));
  } catch {
    return false;
  }
}

export async function handleMcpRequest(request, env, corsHeaders) {
  if (request.method === "GET") {
    return new Response(
      JSON.stringify({
        ...SERVER_INFO,
        protocolVersion: MCP_PROTOCOL_VERSION,
        transport: "streamable-http",
        endpoint: "https://kyb.soupup.ai/mcp",
        tools: MCP_TOOLS.map((t) => t.name),
      }, null, 2),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(
      JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error: invalid JSON" } }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }

  const { id = null, method = "", params = {} } = body || {};
  const ok = (result) =>
    new Response(JSON.stringify({ jsonrpc: "2.0", id, result }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  const err = (code, message) =>
    new Response(JSON.stringify({ jsonrpc: "2.0", id, error: { code, message } }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });

  if (method && method.startsWith("notifications/")) {
    return new Response(null, { status: 202, headers: corsHeaders });
  }

  if (method === "initialize") {
    return ok({
      protocolVersion: MCP_PROTOCOL_VERSION,
      capabilities: { tools: { listChanged: false } },
      serverInfo: SERVER_INFO,
    });
  }

  if (method === "ping") return ok({});

  if (method === "tools/list") {
    return ok({ tools: MCP_TOOLS });
  }

  if (method === "tools/call") {
    const toolName = params?.name;
    const args = params?.arguments || {};
    try {
      let data;
      if (toolName === "verify_company_kyb") data = await runVerifyCompanyKyb(env, args);
      else if (toolName === "verify_legal_entity") data = await runVerifyLegalEntity(env, args);
      else if (toolName === "validate_tax_or_bank_id") data = await runValidateTaxOrBankId(args);
      else if (toolName === "screen_sanctions") data = await runScreenSanctions(env, args);
      else if (toolName === "batch_verify_vendors") {
        const isPro = await checkApiKeyIsPro(env, request);
        data = await runBatchVerifyVendors(env, { vendors: args.vendors, isPro });
      } else {
        return err(-32602, `Unknown tool: ${toolName}`);
      }

      try {
        env.ANALYTICS?.writeDataPoint({
          blobs: ["mcp_tool", toolName, String(data?.verdict || ""), (request.headers.get("User-Agent") || "").slice(0, 80), request.cf?.country || "XX"],
          doubles: [1],
          indexes: [toolName],
        });
      } catch {}

      return ok({
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
        structuredContent: data,
        isError: false,
      });
    } catch (e) {
      return err(-32603, e?.message || "Tool execution failed");
    }
  }

  return err(-32601, `Method not found: ${method}`);
}
