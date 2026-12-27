// Clean, high-trust interactive KYB, Tax ID, Entity & Sanctions Verifier UI
// Zero em-dashes. Works both as homepage (/) and dedicated SEO checker pages (/check/*).

import { SEO_CHECKERS } from "./seo.js";

function esc(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderPageHtml({ meta = null, checker = null } = {}) {
  const isSub = Boolean(checker);
  const title = isSub
    ? checker.title
    : "SoupUp KYB | Global Company, Tax ID & Sanctions Verification MCP + API";
  const desc = isSub
    ? checker.desc
    : "Deterministic B2B verification for AI agents and finance teams. Live GLEIF LEI, EU VIES VAT, US SEC EDGAR EIN, US OFAC + UN + EU sanctions screening, and India GSTIN/PAN/CIN/IBAN checksums via Remote MCP and REST API.";
  const canonical = isSub ? `https://kyb.soupup.ai/check/${checker.slug}` : "https://kyb.soupup.ai/";
  const h1 = isSub ? checker.h1 : "Verify any company, tax ID, or sanctions hit in one call.";
  const lead = isSub
    ? checker.desc
    : "Deterministic KYB verification backed directly by GLEIF (CC0), EU VIES, US SEC EDGAR, US OFAC, UN Security Council, and EU Financial Sanctions. Zero web-search hallucination, ready for AI agents via Remote MCP.";

  const totalSanctions = meta?.sanctions_total ? meta.sanctions_total.toLocaleString() : "26,000+";
  const secCount = meta?.sec_issuers ? meta.sec_issuers.toLocaleString() : "10,000+";
  const asOf = meta?.generated_at ? meta.generated_at.slice(0, 10) : new Date().toISOString().slice(0, 10);

  const defaultTab = checker?.defaultTab || "kyb";
  const sampleId = checker?.sampleId || "";
  const sampleType = checker?.sampleType || "AUTO";

  const checkerLinks = Object.values(SEO_CHECKERS)
    .map(
      (c) =>
        `<a class="foot-link${checker?.slug === c.slug ? " active" : ""}" href="/check/${c.slug}">${esc(c.slug.toUpperCase().replace("-", " "))} Checker</a>`
    )
    .join("");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "SoupUp KYB Verification MCP",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web, MCP",
    url: canonical,
    description: desc,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}" />
  <link rel="canonical" href="${esc(canonical)}" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(desc)}" />
  <meta property="og:url" content="${esc(canonical)}" />
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet" />
  <script>
    (function(){
      try {
        var qs = new URLSearchParams(location.search);
        if (qs.get('internal') === '1') localStorage.setItem('soupup_internal', '1');
        if (qs.get('internal') === '0') localStorage.removeItem('soupup_internal');
        var isBot = Boolean(navigator.webdriver) || /bot|crawler|spider|slurp|headlesschrome|playwright|puppeteer|curl|wget|lighthouse|pagespeed/i.test(navigator.userAgent || '');
        if (isBot || localStorage.getItem('soupup_internal') === '1' || location.hostname === 'localhost') return;
      } catch (e) {}
      var s = document.createElement('script'); s.async = true;
      s.src = 'https://www.googletagmanager.com/gtag/js?id=G-X9W87ME6TZ';
      document.head.appendChild(s);
      window.dataLayer = window.dataLayer || [];
      window.gtag = function(){ dataLayer.push(arguments); };
      gtag('js', new Date());
      gtag('config', 'G-X9W87ME6TZ', { send_page_view: true });
    })();
    function trackKyb(ev, params) { try { if (typeof window.gtag === 'function') window.gtag('event', ev, params || {}); } catch (e) {} }
  </script>
  <style>
    :root {
      --bg: #070b12;
      --surface: #0e1523;
      --surface2: #141e31;
      --border: #22304a;
      --text: #f1f5f9;
      --muted: #94a3b8;
      --accent: #38bdf8;
      --green: #10b981;
      --amber: #f59e0b;
      --red: #ef4444;
    }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; background: var(--bg); color: var(--text); font-family: 'Inter', system-ui, sans-serif; line-height: 1.5; }
    a { color: var(--accent); text-decoration: none; }
    a:hover { text-decoration: underline; }
    .nav {
      position: sticky; top: 0; z-index: 20;
      background: rgba(7, 11, 18, 0.88); backdrop-filter: blur(12px);
      border-bottom: 1px solid var(--border);
      padding: 13px 22px; display: flex; align-items: center; justify-content: space-between; gap: 14px;
    }
    .brand { display: inline-flex; align-items: center; gap: 10px; color: var(--text); font-weight: 800; font-size: 16px; letter-spacing: -0.02em; text-decoration: none !important; }
    .badge { font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 99px; background: rgba(56, 189, 248, 0.14); color: var(--accent); border: 1px solid rgba(56, 189, 248, 0.35); }
    .nav-links { display: flex; align-items: center; gap: 16px; font-size: 13.5px; color: var(--muted); }
    .nav-links a { color: var(--muted); }
    .nav-links a:hover { color: var(--text); text-decoration: none; }
    .wrap { max-width: 1060px; margin: 0 auto; padding: 34px 20px 72px; }
    .hero-kicker { display: inline-flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 600; color: var(--green); background: rgba(16, 185, 129, 0.1); border: 1px solid rgba(16, 185, 129, 0.28); padding: 4px 11px; border-radius: 99px; margin-bottom: 14px; }
    h1 { margin: 0 0 12px; font-size: clamp(1.85rem, 4vw, 2.75rem); line-height: 1.12; letter-spacing: -0.03em; max-width: 22ch; }
    .lead { margin: 0 0 24px; color: var(--muted); font-size: 15.5px; max-width: 68ch; }
    .stat-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 10px; margin-bottom: 26px; }
    .stat { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 13px 15px; }
    .stat strong { display: block; font-size: 19px; color: var(--text); font-variant-numeric: tabular-nums; }
    .stat span { font-size: 12px; color: var(--muted); }
    .workbench { background: var(--surface); border: 1px solid var(--border); border-radius: 16px; overflow: hidden; margin-bottom: 28px; }
    .tabs { display: flex; flex-wrap: wrap; border-bottom: 1px solid var(--border); background: #0b111d; padding: 0 10px; gap: 4px; }
    .tab-btn {
      background: transparent; border: none; border-bottom: 2px solid transparent; color: var(--muted);
      padding: 13px 15px; font-weight: 600; font-size: 13.5px; cursor: pointer; font-family: inherit;
    }
    .tab-btn.active { color: var(--accent); border-bottom-color: var(--accent); }
    .tab-btn:hover { color: var(--text); }
    .wb-body { padding: 20px; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 12px; margin-bottom: 14px; }
    label { display: block; font-size: 11.5px; font-weight: 600; color: var(--muted); margin-bottom: 5px; text-transform: uppercase; letter-spacing: 0.05em; }
    input, select {
      width: 100%; background: #070b12; color: var(--text); border: 1px solid var(--border);
      border-radius: 9px; padding: 10px 12px; font-size: 14px; font-family: inherit; outline: none;
    }
    input:focus, select:focus { border-color: var(--accent); }
    .row-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 7px;
      padding: 10px 18px; border-radius: 9px; font-weight: 700; font-size: 13.5px;
      border: 1px solid var(--border); background: var(--surface2); color: var(--text); cursor: pointer; font-family: inherit;
    }
    .btn.primary { background: var(--accent); color: #061018; border-color: var(--accent); }
    .btn.primary:hover { filter: brightness(1.08); }
    .btn.chip { padding: 6px 11px; font-size: 12px; font-weight: 500; color: var(--muted); }
    .btn.chip:hover { color: var(--text); border-color: var(--accent); }
    .result-box { margin-top: 18px; border-top: 1px solid var(--border); padding-top: 18px; display: none; }
    .result-box.show { display: block; }
    .verdict-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; }
    .verdict-pill { display: inline-flex; align-items: center; gap: 7px; font-weight: 800; font-size: 13px; padding: 5px 12px; border-radius: 99px; letter-spacing: 0.04em; }
    .v-PASS { background: rgba(16, 185, 129, 0.16); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.4); }
    .v-REVIEW { background: rgba(245, 158, 11, 0.16); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.4); }
    .v-FAIL { background: rgba(239, 68, 68, 0.16); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.4); }
    .v-UNAVAILABLE { background: rgba(148, 163, 184, 0.16); color: #cbd5e1; border: 1px solid rgba(148, 163, 184, 0.4); }
    .summary-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 10px; margin-bottom: 14px; }
    .sum-card { background: #080d17; border: 1px solid var(--border); border-radius: 10px; padding: 11px 13px; }
    .sum-card small { display: block; font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.04em; }
    .sum-card div { font-size: 13.5px; font-weight: 600; color: var(--text); margin-top: 3px; word-break: break-word; }
    pre {
      margin: 0; padding: 14px; border-radius: 10px; background: #05080f; border: 1px solid var(--border);
      max-width: 100%; overflow-x: auto; font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 12px; color: #cbd5e1;
      max-height: 420px;
    }
    .grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(310px, 1fr)); gap: 16px; margin-bottom: 26px; }
    .card { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 18px; min-width: 0; }
    .card h2 { margin: 0 0 8px; font-size: 16.5px; }
    .card p { margin: 0 0 12px; font-size: 13.5px; color: var(--muted); }
    ul.clean { margin: 0; padding-left: 18px; font-size: 13.5px; color: #cbd5e1; }
    ul.clean li { margin-bottom: 7px; }
    .mcp-code-wrap { position: relative; }
    .copy-btn { position: absolute; top: 8px; right: 8px; font-size: 11.5px; padding: 5px 10px; }
    .tool-row { padding: 10px 0; border-bottom: 1px solid rgba(34, 48, 74, 0.55); }
    .tool-row:last-child { border-bottom: none; }
    .tool-name { font-family: 'JetBrains Mono', monospace; font-size: 13px; color: var(--accent); font-weight: 600; }
    .tool-desc { font-size: 13px; color: var(--muted); margin-top: 3px; }
    footer { border-top: 1px solid var(--border); margin-top: 40px; padding-top: 22px; font-size: 13px; color: var(--muted); }
    .foot-grid { display: flex; flex-wrap: wrap; gap: 10px 16px; margin-bottom: 14px; }
    .foot-link { color: var(--muted); font-size: 12.5px; }
    .foot-link.active, .foot-link:hover { color: var(--accent); }
    @media (max-width: 640px) { .nav-links { display: none; } }
  </style>
</head>
<body>
  <nav class="nav">
    <a class="brand" href="/">
      <span>soupup.ai</span>
      <span class="badge">KYB MCP</span>
    </a>
    <div class="nav-links">
      <a href="#workbench">Live Verifier</a>
      <a href="#mcp">Connect MCP</a>
      <a href="#sources">Primary Sources</a>
      <a href="/llms.txt">llms.txt</a>
      <a href="/.well-known/mcp.json">mcp.json</a>
    </div>
  </nav>

  <main class="wrap">
    <div class="hero-kicker">Official Primary Registries · Zero Auth for Single Lookups · Updated ${esc(asOf)}</div>
    <h1>${esc(h1)}</h1>
    <p class="lead">${esc(lead)}</p>

    <section class="stat-strip">
      <div class="stat"><strong>3.54M+</strong><span>GLEIF Global LEI Entities (CC0)</span></div>
      <div class="stat"><strong>27 EU + XI</strong><span>Live European Commission VIES VAT</span></div>
      <div class="stat"><strong>${esc(totalSanctions)}</strong><span>OFAC + UNSC + EU Sanctions Records</span></div>
      <div class="stat"><strong>${esc(secCount)}</strong><span>US SEC EDGAR Public Issuers (EIN)</span></div>
      <div class="stat"><strong>11 ID Types</strong><span>GSTIN, PAN, CIN, IFSC, IBAN, EIN, ABN</span></div>
    </section>

    <section id="workbench" class="workbench">
      <div class="tabs" role="tablist">
        <button class="tab-btn${defaultTab === "kyb" ? " active" : ""}" data-tab="kyb">Full Company KYB</button>
        <button class="tab-btn${defaultTab === "tax" ? " active" : ""}" data-tab="tax">Tax &amp; Bank ID Validator</button>
        <button class="tab-btn${defaultTab === "entity" ? " active" : ""}" data-tab="entity">LEI &amp; SEC Entity Lookup</button>
        <button class="tab-btn${defaultTab === "sanctions" ? " active" : ""}" data-tab="sanctions">OFAC / UN / EU Sanctions</button>
      </div>

      <div class="wb-body">
        <div id="pane-kyb" class="pane" style="display:${defaultTab === "kyb" ? "block" : "none"}">
          <div class="form-grid">
            <div><label>Company Legal Name</label><input id="kyb-name" placeholder="e.g. Apple Inc. or Google Ireland Limited" /></div>
            <div><label>Tax ID (EU VAT / GSTIN / EIN / ABN)</label><input id="kyb-tax" placeholder="e.g. IE6388047V or 27AAACR5055K1Z7" /></div>
            <div><label>Optional LEI (20 chars)</label><input id="kyb-lei" placeholder="e.g. HWUPKR0MPOU8FGXBT394" /></div>
            <div><label>Optional IBAN</label><input id="kyb-iban" placeholder="e.g. DE89370400440532013000" /></div>
          </div>
          <div class="row-actions">
            <button class="btn primary" id="run-kyb">Run Full KYB Check</button>
            <button class="btn chip" data-sample="kyb-google">Sample: Google Ireland + VIES</button>
            <button class="btn chip" data-sample="kyb-apple">Sample: Apple Inc. + LEI + SEC</button>
            <button class="btn chip" data-sample="kyb-sanctioned">Sample: Sanctioned Entity (FAIL)</button>
          </div>
        </div>

        <div id="pane-tax" class="pane" style="display:${defaultTab === "tax" ? "block" : "none"}">
          <div class="form-grid">
            <div><label>Tax ID, LEI, or IBAN</label><input id="tax-id" value="${defaultTab === "tax" ? esc(sampleId) : ""}" placeholder="e.g. IE6388047V, 27AAACR5055K1Z7, DE89370400440532013000" /></div>
            <div>
              <label>ID Type</label>
              <select id="tax-type">
                ${["AUTO","EU_VAT","IN_GSTIN","IN_PAN","IN_CIN","IN_IFSC","IBAN","LEI","US_EIN","GB_VAT","AU_ABN","SG_UEN"]
                  .map((t) => `<option value="${t}"${sampleType === t ? " selected" : ""}>${t}</option>`)
                  .join("")}
              </select>
            </div>
            <div><label>Optional Country (ISO-2)</label><input id="tax-cc" placeholder="e.g. IE, DE, IN, US, AU" maxlength="2" /></div>
          </div>
          <div class="row-actions">
            <button class="btn primary" id="run-tax">Validate ID</button>
            <button class="btn chip" data-sample="tax-vies">EU VAT (IE6388047V)</button>
            <button class="btn chip" data-sample="tax-gstin">India GSTIN</button>
            <button class="btn chip" data-sample="tax-iban">German IBAN</button>
            <button class="btn chip" data-sample="tax-cin">India CIN</button>
            <button class="btn chip" data-sample="tax-ein">US EIN</button>
          </div>
        </div>

        <div id="pane-entity" class="pane" style="display:${defaultTab === "entity" ? "block" : "none"}">
          <div class="form-grid">
            <div><label>Company Name</label><input id="ent-name" placeholder="e.g. Apple Inc." /></div>
            <div><label>20-Char LEI</label><input id="ent-lei" value="${defaultTab === "entity" ? esc(sampleId) : ""}" placeholder="e.g. HWUPKR0MPOU8FGXBT394" /></div>
            <div><label>US Ticker (SEC EDGAR)</label><input id="ent-ticker" placeholder="e.g. AAPL, MSFT" /></div>
            <div><label>Parent Ownership Tree</label><select id="ent-own"><option value="true">Include direct &amp; ultimate parents</option><option value="false">Entity record only</option></select></div>
          </div>
          <div class="row-actions">
            <button class="btn primary" id="run-entity">Verify Entity</button>
            <button class="btn chip" data-sample="ent-apple">Apple Inc. (LEI + SEC EIN)</button>
            <button class="btn chip" data-sample="ent-stripe">Search: Stripe</button>
          </div>
        </div>

        <div id="pane-sanctions" class="pane" style="display:${defaultTab === "sanctions" ? "block" : "none"}">
          <div class="form-grid">
            <div><label>Company or Individual Name</label><input id="sanc-q" value="${defaultTab === "sanctions" ? esc(sampleId) : ""}" placeholder="e.g. BANCO NACIONAL DE CUBA" /></div>
            <div>
              <label>Target Type</label>
              <select id="sanc-type">
                <option value="any">Any (Entity / Individual / Vessel)</option>
                <option value="entity">Entity / Company</option>
                <option value="individual">Individual</option>
              </select>
            </div>
            <div><label>Min Match Score (0.70 - 1.00)</label><input id="sanc-score" value="0.82" type="number" step="0.02" min="0.7" max="1" /></div>
          </div>
          <div class="row-actions">
            <button class="btn primary" id="run-sanctions">Screen OFAC + UN + EU</button>
            <button class="btn chip" data-sample="sanc-hit">Test Known OFAC Hit</button>
            <button class="btn chip" data-sample="sanc-clean">Test Clean Company</button>
          </div>
        </div>

        <div id="result-box" class="result-box">
          <div class="verdict-bar">
            <span id="verdict-pill" class="verdict-pill v-PASS">PASS</span>
            <span id="receipt-meta" style="font-size:12px;color:var(--muted);font-family:'JetBrains Mono',monospace;"></span>
          </div>
          <div id="summary-grid" class="summary-grid"></div>
          <pre id="result-json"></pre>
        </div>
      </div>
    </section>

    ${
      isSub && checker.bullets?.length
        ? `<section class="card" style="margin-bottom:26px">
      <h2>What this validator verifies</h2>
      <ul class="clean">${checker.bullets.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>
    </section>`
        : ""
    }

    <section id="mcp" class="grid2">
      <div class="card">
        <h2>Connect to Your AI Agent (Remote MCP)</h2>
        <p>Add <code>https://kyb.soupup.ai/mcp</code> to Claude Desktop, Cursor, Windsurf, or any MCP 2025-11-25 client. Zero API key needed for single checks and up to 5-vendor batches.</p>
        <div class="mcp-code-wrap">
          <button class="btn copy-btn" id="copy-mcp">Copy JSON</button>
          <pre id="mcp-snippet">{
  "mcpServers": {
    "soupup-kyb": {
      "url": "https://kyb.soupup.ai/mcp"
    }
  }
}</pre>
        </div>
        <p style="margin-top:12px;margin-bottom:0;font-size:12.5px;">REST endpoint example: <code>POST https://kyb.soupup.ai/v1/kyb</code> · Discovery: <a href="/.well-known/mcp.json">/.well-known/mcp.json</a></p>
      </div>

      <div class="card">
        <h2>5 Lean Tools (&lt; 1,800 Context Tokens)</h2>
        <div class="tool-row"><div class="tool-name">verify_company_kyb</div><div class="tool-desc">One-shot pre-flight check: GLEIF/SEC + Tax ID/EU VIES + IBAN + OFAC/UN/EU sanctions.</div></div>
        <div class="tool-row"><div class="tool-name">verify_legal_entity</div><div class="tool-desc">GLEIF Global LEI lookup (CC0) + ownership parents + US SEC EDGAR official EIN &amp; CIK.</div></div>
        <div class="tool-row"><div class="tool-name">validate_tax_or_bank_id</div><div class="tool-desc">Live EU VIES VAT + GSTIN (Mod-36), PAN, CIN, IFSC, IBAN (86 countries), EIN, UK VAT, AU ABN, SG UEN.</div></div>
        <div class="tool-row"><div class="tool-name">screen_sanctions</div><div class="tool-desc">Sub-20ms screening across US OFAC (SDN + Non-SDN + Aliases), UNSC, and EU FSF lists.</div></div>
        <div class="tool-row"><div class="tool-name">batch_verify_vendors</div><div class="tool-desc">Bulk vendor verification (up to 5 free; up to 50/call with SoupUp API key).</div></div>
      </div>
    </section>

    <section id="sources" class="card">
      <h2>Primary Official Data Sources &amp; Compliance Policy</h2>
      <p>Every response includes exact source citations, dataset <code>as_of</code> timestamps, and a deterministic SHA-256 <code>receipt_id</code>. Upstream outages (such as EU VIES member-state maintenance) always return <code>UNAVAILABLE</code> rather than falsely reporting <code>FAIL</code>.</p>
      <ul class="clean">
        <li><strong>GLEIF Global LEI Index (CC0):</strong> Live v1 API covering 3.54M+ entities, active/lapsed status, and direct/ultimate parent relationships.</li>
        <li><strong>European Commission VIES:</strong> Live REST validation across all 27 EU member states and Northern Ireland (XI).</li>
        <li><strong>US SEC EDGAR:</strong> Public issuer ticker-to-CIK index and live submissions endpoint for official IRS EINs and SIC classifications.</li>
        <li><strong>Triple Sanctions Index:</strong> US Treasury OFAC (SDN + ALT + Consolidated Non-SDN), UN Security Council Consolidated XML, and EU Financial Sanctions CSV, refreshed automatically on Cloudflare R2.</li>
      </ul>
    </section>

    <footer>
      <div class="foot-grid">
        <a class="foot-link" href="/">KYB Home</a>
        ${checkerLinks}
        <a class="foot-link" href="/v1/meta">Dataset Status JSON</a>
        <a class="foot-link" href="https://soupup.ai">soupup.ai</a>
        <a class="foot-link" href="https://dm.soupup.ai">SoupUp DM</a>
        <a class="foot-link" href="https://sfx.soupup.ai">SoupUp SFX</a>
      </div>
      <div>Informational primary-source lookup only; not legal or formal AML/KYC certification.</div>
    </footer>
  </main>

  <script>
    const tabs = document.querySelectorAll('.tab-btn');
    const panes = { kyb: document.getElementById('pane-kyb'), tax: document.getElementById('pane-tax'), entity: document.getElementById('pane-entity'), sanctions: document.getElementById('pane-sanctions') };
    function setTab(name) {
      tabs.forEach(b => b.classList.toggle('active', b.dataset.tab === name));
      Object.entries(panes).forEach(([k, el]) => { if (el) el.style.display = k === name ? 'block' : 'none'; });
    }
    tabs.forEach(b => b.addEventListener('click', () => { setTab(b.dataset.tab); trackKyb('kyb_tab_switch', { tab: b.dataset.tab }); }));

    const resultBox = document.getElementById('result-box');
    const verdictPill = document.getElementById('verdict-pill');
    const receiptMeta = document.getElementById('receipt-meta');
    const summaryGrid = document.getElementById('summary-grid');
    const resultJson = document.getElementById('result-json');

    async function callApi(endpoint, payload, btn) {
      const orig = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Verifying...';
      try {
        const res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        const data = await res.json();
        const v = data.verdict || 'REVIEW';
        trackKyb('kyb_verify_run', { endpoint: endpoint, verdict: v, id_type: data.id_type || '' });
        verdictPill.textContent = v;
        verdictPill.className = 'verdict-pill v-' + v;
        receiptMeta.textContent = (data.receipt_id ? 'Receipt: ' + data.receipt_id + ' · ' : '') + (data.checked_at || '');
        const cards = [];
        if (data.summary) {
          Object.entries(data.summary).forEach(([k, val]) => { if (val) cards.push([k.replace(/_/g, ' '), String(val)]); });
        } else {
          if (data.id_type) cards.push(['ID Type', data.id_type]);
          if (data.normalized) cards.push(['Normalized', data.normalized]);
          if (data.registered_name) cards.push(['Registered Name', data.registered_name]);
          if (data.registry_status) cards.push(['Registry Status', data.registry_status]);
          if (data.gleif?.entity?.legal_name || data.gleif?.top_match?.legal_name) cards.push(['GLEIF Legal Name', data.gleif?.entity?.legal_name || data.gleif?.top_match?.legal_name]);
          if (data.sec_edgar?.ein) cards.push(['SEC Official EIN', data.sec_edgar.ein]);
          if (typeof data.match_count === 'number') cards.push(['Sanctions Hits', String(data.match_count)]);
          if (data.reason) cards.push(['Summary', data.reason]);
        }
        summaryGrid.innerHTML = cards.slice(0, 6).map(([k, val]) => '<div class="sum-card"><small>' + k.replace(/</g,'&lt;') + '</small><div>' + val.replace(/</g,'&lt;') + '</div></div>').join('');
        resultJson.textContent = JSON.stringify(data, null, 2);
        resultBox.classList.add('show');
      } catch (e) {
        resultJson.textContent = 'Request failed: ' + (e.message || e);
        resultBox.classList.add('show');
      } finally {
        btn.disabled = false;
        btn.textContent = orig;
      }
    }

    document.getElementById('run-kyb').addEventListener('click', (e) => {
      callApi('/v1/kyb', {
        company_name: document.getElementById('kyb-name').value.trim(),
        tax_id: document.getElementById('kyb-tax').value.trim(),
        lei: document.getElementById('kyb-lei').value.trim(),
        iban: document.getElementById('kyb-iban').value.trim(),
      }, e.target);
    });
    document.getElementById('run-tax').addEventListener('click', (e) => {
      callApi('/v1/validate', {
        id: document.getElementById('tax-id').value.trim(),
        id_type: document.getElementById('tax-type').value,
        country: document.getElementById('tax-cc').value.trim(),
      }, e.target);
    });
    document.getElementById('run-entity').addEventListener('click', (e) => {
      callApi('/v1/entity', {
        company_name: document.getElementById('ent-name').value.trim(),
        lei: document.getElementById('ent-lei').value.trim(),
        ticker: document.getElementById('ent-ticker').value.trim(),
        include_ownership: document.getElementById('ent-own').value === 'true',
      }, e.target);
    });
    document.getElementById('run-sanctions').addEventListener('click', (e) => {
      callApi('/v1/sanctions', {
        query: document.getElementById('sanc-q').value.trim(),
        entity_type: document.getElementById('sanc-type').value,
        min_score: Number(document.getElementById('sanc-score').value || 0.82),
      }, e.target);
    });

    document.querySelectorAll('[data-sample]').forEach(btn => {
      btn.addEventListener('click', () => {
        const s = btn.dataset.sample;
        if (s === 'kyb-google') {
          document.getElementById('kyb-name').value = 'Google Ireland Limited';
          document.getElementById('kyb-tax').value = 'IE6388047V';
          document.getElementById('kyb-lei').value = '';
          document.getElementById('kyb-iban').value = '';
          document.getElementById('run-kyb').click();
        } else if (s === 'kyb-apple') {
          document.getElementById('kyb-name').value = 'Apple Inc.';
          document.getElementById('kyb-tax').value = '94-2404110';
          document.getElementById('kyb-lei').value = 'HWUPKR0MPOU8FGXBT394';
          document.getElementById('kyb-iban').value = '';
          document.getElementById('run-kyb').click();
        } else if (s === 'kyb-sanctioned') {
          document.getElementById('kyb-name').value = 'BANCO NACIONAL DE CUBA';
          document.getElementById('kyb-tax').value = '';
          document.getElementById('kyb-lei').value = '';
          document.getElementById('kyb-iban').value = '';
          document.getElementById('run-kyb').click();
        } else if (s === 'tax-vies') {
          document.getElementById('tax-id').value = 'IE6388047V'; document.getElementById('tax-type').value = 'EU_VAT'; document.getElementById('run-tax').click();
        } else if (s === 'tax-gstin') {
          document.getElementById('tax-id').value = '27AAACR5055K1Z7'; document.getElementById('tax-type').value = 'IN_GSTIN'; document.getElementById('run-tax').click();
        } else if (s === 'tax-iban') {
          document.getElementById('tax-id').value = 'DE89370400440532013000'; document.getElementById('tax-type').value = 'IBAN'; document.getElementById('run-tax').click();
        } else if (s === 'tax-cin') {
          document.getElementById('tax-id').value = 'L17110MH1973PLC019786'; document.getElementById('tax-type').value = 'IN_CIN'; document.getElementById('run-tax').click();
        } else if (s === 'tax-ein') {
          document.getElementById('tax-id').value = '94-2404110'; document.getElementById('tax-type').value = 'US_EIN'; document.getElementById('run-tax').click();
        } else if (s === 'ent-apple') {
          document.getElementById('ent-name').value = 'Apple Inc.'; document.getElementById('ent-lei').value = 'HWUPKR0MPOU8FGXBT394'; document.getElementById('ent-ticker').value = 'AAPL'; document.getElementById('run-entity').click();
        } else if (s === 'ent-stripe') {
          document.getElementById('ent-name').value = 'Stripe'; document.getElementById('ent-lei').value = ''; document.getElementById('ent-ticker').value = ''; document.getElementById('run-entity').click();
        } else if (s === 'sanc-hit') {
          document.getElementById('sanc-q').value = 'BANCO NACIONAL DE CUBA'; document.getElementById('run-sanctions').click();
        } else if (s === 'sanc-clean') {
          document.getElementById('sanc-q').value = 'Apple Inc.'; document.getElementById('run-sanctions').click();
        }
      });
    });

    document.getElementById('copy-mcp').addEventListener('click', (e) => {
      navigator.clipboard.writeText(document.getElementById('mcp-snippet').textContent);
      trackKyb('kyb_mcp_copy', { surface: 'home' });
      e.target.textContent = 'Copied!';
      setTimeout(() => { e.target.textContent = 'Copy JSON'; }, 1500);
    });
  </script>
</body>
</html>`;
}
