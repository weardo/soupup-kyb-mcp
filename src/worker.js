// SoupUp Global KYB, Tax ID & Sanctions Verification MCP + REST API + SEO Web Checker
// Zero D1 full-table scans: static sanctions & SEC indexes live on R2 + isolate memory.

import {
  runBatchVerifyVendors,
  runScreenSanctions,
  runValidateTaxOrBankId,
  runVerifyCompanyKyb,
  runVerifyLegalEntity,
} from "./engine.js";
import { handleMcpRequest, MCP_TOOLS, SERVER_INFO } from "./mcp.js";
import { loadDatasetMeta } from "./sanctions.js";
import {
  renderLlmsTxt,
  renderRobotsTxt,
  renderSitemapXml,
  renderWellKnownMcp,
  SEO_CHECKERS,
} from "./seo.js";
import { renderPageHtml } from "./ui.js";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Mcp-Session-Id, Accept",
};

function jsonRes(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS, ...extraHeaders },
  });
}

async function readJsonBody(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    // 1. Remote MCP Endpoint (Streamable HTTP)
    if (pathname === "/mcp" || pathname === "/mcp/") {
      return handleMcpRequest(request, env, CORS_HEADERS);
    }

    // 2. MCP & Agent Discovery + SEO Feeds
    if ((pathname === "/mcp/.well-known/glama.json" || pathname === "/.well-known/glama.json") && request.method === "GET") {
      return jsonRes(
        {
          $schema: "https://glama.ai/mcp/schemas/connector.json",
          claim: "glama_claim_rLsZmCf-hqN_YiIEXc1wlKe_-PD0xR12",
        },
        200,
        { "Cache-Control": "public, max-age=3600" }
      );
    }
    if ((pathname === "/.well-known/mcp.json" || pathname === "/.well-known/agent-card.json") && request.method === "GET") {
      return jsonRes(renderWellKnownMcp(MCP_TOOLS), 200, { "Cache-Control": "public, max-age=3600" });
    }
    if (pathname === "/robots.txt" && request.method === "GET") {
      return new Response(renderRobotsTxt(), {
        status: 200,
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
      });
    }
    if (pathname === "/sitemap.xml" && request.method === "GET") {
      return new Response(renderSitemapXml(), {
        status: 200,
        headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
      });
    }
    if (pathname === "/llms.txt" && request.method === "GET") {
      const meta = await loadDatasetMeta(env);
      return new Response(renderLlmsTxt(meta), {
        status: 200,
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
      });
    }

    // 3. REST API (/v1/*)
    if (pathname === "/v1/health" || pathname === "/v1/meta") {
      const meta = await loadDatasetMeta(env);
      return jsonRes({ ok: true, service: SERVER_INFO.name, version: SERVER_INFO.version, datasets: meta }, 200, {
        "Cache-Control": "public, max-age=300",
      });
    }

    if (pathname === "/v1/kyb" && request.method === "POST") {
      const body = await readJsonBody(request);
      if (!body) return jsonRes({ ok: false, error: "Invalid JSON body" }, 400);
      return jsonRes(await runVerifyCompanyKyb(env, body));
    }

    if (pathname === "/v1/entity" && request.method === "POST") {
      const body = await readJsonBody(request);
      if (!body) return jsonRes({ ok: false, error: "Invalid JSON body" }, 400);
      return jsonRes(await runVerifyLegalEntity(env, body));
    }

    if (pathname === "/v1/validate" && request.method === "POST") {
      const body = await readJsonBody(request);
      if (!body) return jsonRes({ ok: false, error: "Invalid JSON body" }, 400);
      return jsonRes(await runValidateTaxOrBankId(body));
    }

    if (pathname === "/v1/sanctions" && request.method === "POST") {
      const body = await readJsonBody(request);
      if (!body) return jsonRes({ ok: false, error: "Invalid JSON body" }, 400);
      return jsonRes(await runScreenSanctions(env, body));
    }

    if (pathname === "/v1/batch" && request.method === "POST") {
      const body = await readJsonBody(request);
      if (!body) return jsonRes({ ok: false, error: "Invalid JSON body" }, 400);
      const isPro = await checkApiKeyIsPro(env, request);
      return jsonRes(await runBatchVerifyVendors(env, { vendors: body.vendors, isPro }));
    }

    // 4. Interactive Web UI & Programmatic SEO Checker Pages
    if (pathname === "/" && request.method === "GET") {
      const meta = await loadDatasetMeta(env);
      return new Response(renderPageHtml({ meta }), {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300, s-maxage=1800" },
      });
    }

    if (pathname.startsWith("/check/") && request.method === "GET") {
      const slug = pathname.slice("/check/".length).replace(/\/+$/, "").toLowerCase();
      const checker = SEO_CHECKERS[slug];
      if (!checker) return new Response("Checker page not found", { status: 404 });
      const meta = await loadDatasetMeta(env);
      return new Response(renderPageHtml({ meta, checker }), {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300, s-maxage=1800" },
      });
    }

    return jsonRes({ ok: false, error: "Not found", endpoints: ["/mcp", "/.well-known/mcp.json", "/v1/kyb", "/v1/entity", "/v1/validate", "/v1/sanctions", "/v1/batch", "/v1/meta"] }, 404);
  },
};
