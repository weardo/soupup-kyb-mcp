// Live official primary registry connectors (GLEIF CC0, EU Commission VIES, US SEC EDGAR)
// Edge-cached with Cloudflare Cache API; strict timeouts; NEVER conflates upstream outages with "invalid".

import { parseEuVat, validateLei } from "./validators.js";

const UA = "SoupUpKYB/1.0 (https://kyb.soupup.ai; abhishek@soupup.ai)";
const LEGAL_SUFFIX_RE = /\b(llc|ltd|limited|inc|incorporated|corp|corporation|co|company|plc|gmbh|ag|sa|sarl|sas|bv|nv|srl|spa|pvt|private|llp|lp|pte|sdn|bhd|holdings|holding|group)\b/gi;

let memSecIndex = null;
let memSecLoadedAt = 0;

function normalizeForLookup(raw, stripLegal = false) {
  let s = String(raw || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (stripLegal) {
    const stripped = s.replace(LEGAL_SUFFIX_RE, " ").replace(/\s+/g, " ").trim();
    if (stripped) s = stripped;
  }
  return s;
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 6500) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: ctrl.signal });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    return { ok: res.ok, status: res.status, json, text };
  } finally {
    clearTimeout(timer);
  }
}

async function edgeCachedJson(cacheKeyUrl, ttlSec, fetcher, shouldCache = (d) => Boolean(d)) {
  const cache = typeof caches !== "undefined" && caches.default ? caches.default : null;
  const req = cache ? new Request(cacheKeyUrl, { method: "GET" }) : null;
  if (cache && req) {
    try {
      const hit = await cache.match(req);
      if (hit) return await hit.json();
    } catch {}
  }
  const data = await fetcher();
  if (cache && req && shouldCache(data)) {
    try {
      await cache.put(
        req,
        new Response(JSON.stringify(data), {
          status: 200,
          headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${ttlSec}` },
        })
      );
    } catch {}
  }
  return data;
}

function formatGleifRecord(rec, goldenCopyDate = null) {
  if (!rec || !rec.attributes) return null;
  const attr = rec.attributes;
  const ent = attr.entity || {};
  const reg = attr.registration || {};
  const addr = ent.legalAddress || {};
  const hq = ent.headquartersAddress || {};

  const entityStatus = ent.status || "UNKNOWN";
  const regStatus = reg.status || "UNKNOWN";
  let verdict = "REVIEW";
  if (entityStatus === "ACTIVE" && regStatus === "ISSUED") verdict = "PASS";
  else if (entityStatus === "INACTIVE" || regStatus === "RETIRED" || regStatus === "ANNULLED") verdict = "FAIL";

  return {
    lei: attr.lei || rec.id,
    legal_name: ent.legalName?.name || "",
    other_names: (ent.otherNames || []).map((x) => x.name).filter(Boolean).slice(0, 6),
    entity_status: entityStatus,
    registration_status: regStatus,
    verdict,
    jurisdiction: ent.jurisdiction || addr.country || "",
    legal_form_code: ent.legalForm?.id || null,
    category: ent.category || null,
    registered_as: ent.registeredAs || null,
    bic: attr.bic || [],
    legal_address: {
      lines: addr.addressLines || [],
      city: addr.city || "",
      region: addr.region || "",
      country: addr.country || "",
      postal_code: addr.postalCode || "",
    },
    headquarters_address: {
      lines: hq.addressLines || [],
      city: hq.city || "",
      country: hq.country || "",
      postal_code: hq.postalCode || "",
    },
    initial_registration_date: reg.initialRegistrationDate || null,
    last_update_date: reg.lastUpdateDate || null,
    next_renewal_date: reg.nextRenewalDate || null,
    managing_lou: reg.managingLou || null,
    golden_copy_date: goldenCopyDate,
    source_url: `https://search.gleif.org/#/record/${encodeURIComponent(attr.lei || rec.id)}`,
  };
}

export async function lookupGleifByLei(rawLei, includeOwnership = false) {
  const local = validateLei(rawLei);
  if (!local.syntax_valid || !local.checksum_valid) {
    return {
      found: false,
      registry_status: "INVALID_INPUT",
      verdict: "FAIL",
      local_check: local,
      source: { name: "GLEIF API v1 (CC0)", url: "https://api.gleif.org/" },
    };
  }
  const lei = local.normalized;
  const cacheUrl = `https://kyb.soupup.ai/__cache/gleif/lei/${lei}?own=${includeOwnership ? 1 : 0}`;
  return edgeCachedJson(
    cacheUrl,
    21600,
    async () => {
      try {
        const res = await fetchJsonWithTimeout(`https://api.gleif.org/api/v1/lei-records/${encodeURIComponent(lei)}`, {
          headers: { Accept: "application/vnd.api+json", "User-Agent": UA },
        });
        if (res.status === 404) {
          return {
            found: false,
            registry_status: "NOT_FOUND",
            verdict: "FAIL",
            lei,
            local_check: local,
            reason: `LEI ${lei} has valid checksum but was not found in the GLEIF Global LEI Index.`,
            source: { name: "GLEIF API v1 (CC0)", url: `https://api.gleif.org/api/v1/lei-records/${lei}` },
          };
        }
        if (!res.ok || !res.json?.data) {
          return {
            found: false,
            registry_status: "UNAVAILABLE",
            verdict: "UNAVAILABLE",
            lei,
            local_check: local,
            reason: `GLEIF API returned HTTP ${res.status}.`,
            source: { name: "GLEIF API v1 (CC0)", url: "https://api.gleif.org/" },
          };
        }

        const goldenDate = res.json.meta?.goldenCopy?.publishDate || null;
        const entity = formatGleifRecord(res.json.data, goldenDate);
        let ownership = null;
        if (includeOwnership) {
          const [dp, up] = await Promise.all([
            fetchJsonWithTimeout(`https://api.gleif.org/api/v1/lei-records/${encodeURIComponent(lei)}/direct-parent`, {
              headers: { Accept: "application/vnd.api+json", "User-Agent": UA },
            }).catch(() => ({ ok: false })),
            fetchJsonWithTimeout(`https://api.gleif.org/api/v1/lei-records/${encodeURIComponent(lei)}/ultimate-parent`, {
              headers: { Accept: "application/vnd.api+json", "User-Agent": UA },
            }).catch(() => ({ ok: false })),
          ]);
          ownership = {
            direct_parent: dp.ok && dp.json?.data ? formatGleifRecord(dp.json.data, goldenDate) : null,
            ultimate_parent: up.ok && up.json?.data ? formatGleifRecord(up.json.data, goldenDate) : null,
          };
        }

        return {
          found: true,
          registry_status: "VERIFIED",
          verdict: entity.verdict,
          entity,
          ...(ownership ? { ownership } : {}),
          source: {
            name: "GLEIF Global LEI Index (CC0)",
            as_of: goldenDate,
            url: entity.source_url,
          },
        };
      } catch (err) {
        return {
          found: false,
          registry_status: "UNAVAILABLE",
          verdict: "UNAVAILABLE",
          lei,
          local_check: local,
          reason: `GLEIF lookup error: ${err?.message || "timeout"}`,
          source: { name: "GLEIF API v1 (CC0)", url: "https://api.gleif.org/" },
        };
      }
    },
    (d) => d && d.registry_status !== "UNAVAILABLE"
  );
}

export async function searchGleifByName(companyName, country = "", limit = 5) {
  const q = String(companyName || "").trim();
  if (q.length < 2) {
    return { found: false, registry_status: "INVALID_INPUT", verdict: "FAIL", matches: [] };
  }
  const cc = String(country || "").trim().toUpperCase().slice(0, 2);
  const clamped = Math.max(1, Math.min(10, Number(limit) || 5));
  const cacheUrl = `https://kyb.soupup.ai/__cache/gleif/name?q=${encodeURIComponent(q.toLowerCase())}&cc=${cc}&n=${clamped}`;

  return edgeCachedJson(
    cacheUrl,
    21600,
    async () => {
      try {
        const params = new URLSearchParams();
        params.set("filter[entity.legalName]", q);
        if (cc) params.set("filter[entity.legalAddress.country]", cc);
        params.set("page[size]", String(clamped));

        let res = await fetchJsonWithTimeout(`https://api.gleif.org/api/v1/lei-records?${params.toString()}`, {
          headers: { Accept: "application/vnd.api+json", "User-Agent": UA },
        });

        // Fallback to fulltext if exact legalName filter yields 0 hits
        if (res.ok && (!res.json?.data || res.json.data.length === 0)) {
          const ftParams = new URLSearchParams();
          ftParams.set("filter[fulltext]", q);
          if (cc) ftParams.set("filter[entity.legalAddress.country]", cc);
          ftParams.set("page[size]", String(clamped));
          res = await fetchJsonWithTimeout(`https://api.gleif.org/api/v1/lei-records?${ftParams.toString()}`, {
            headers: { Accept: "application/vnd.api+json", "User-Agent": UA },
          });
        }

        if (!res.ok) {
          return {
            found: false,
            registry_status: "UNAVAILABLE",
            verdict: "UNAVAILABLE",
            matches: [],
            reason: `GLEIF search returned HTTP ${res.status}.`,
            source: { name: "GLEIF API v1 (CC0)", url: "https://api.gleif.org/" },
          };
        }

        const goldenDate = res.json?.meta?.goldenCopy?.publishDate || null;
        const matches = (res.json?.data || []).map((r) => formatGleifRecord(r, goldenDate)).filter(Boolean);
        // Prefer ACTIVE + ISSUED first
        matches.sort((a, b) => {
          const score = (x) => (x.entity_status === "ACTIVE" ? 2 : 0) + (x.registration_status === "ISSUED" ? 1 : 0);
          return score(b) - score(a);
        });

        return {
          found: matches.length > 0,
          registry_status: matches.length > 0 ? "VERIFIED" : "NOT_FOUND",
          verdict: matches.length > 0 ? matches[0].verdict : "REVIEW",
          total_matches: res.json?.meta?.pagination?.total || matches.length,
          top_match: matches[0] || null,
          matches,
          source: {
            name: "GLEIF Global LEI Index (CC0)",
            as_of: goldenDate,
            url: "https://search.gleif.org/",
          },
        };
      } catch (err) {
        return {
          found: false,
          registry_status: "UNAVAILABLE",
          verdict: "UNAVAILABLE",
          matches: [],
          reason: `GLEIF search error: ${err?.message || "timeout"}`,
          source: { name: "GLEIF API v1 (CC0)", url: "https://api.gleif.org/" },
        };
      }
    },
    (d) => d && d.registry_status !== "UNAVAILABLE"
  );
}

export async function checkEuVatLive(rawVat, countryHint = "") {
  const local = parseEuVat(rawVat, countryHint);
  if (!local.syntax_valid) {
    return {
      ...local,
      live_registry_verified: false,
      registry_status: "INVALID_SYNTAX",
      source: { name: "EU Commission VIES + ISO Syntax", url: "https://ec.europa.eu/taxation_customs/vies/" },
    };
  }

  const cc = local.country;
  const num = local.vat_number;
  const cacheUrl = `https://kyb.soupup.ai/__cache/vies/${cc}/${encodeURIComponent(num)}`;

  return edgeCachedJson(
    cacheUrl,
    3600,
    async () => {
      try {
        const res = await fetchJsonWithTimeout("https://ec.europa.eu/taxation_customs/vies/rest-api/check-vat-number", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json", "User-Agent": UA },
          body: JSON.stringify({ countryCode: cc, vatNumber: num }),
        }, 7000);

        const j = res.json || {};
        // VIES wraps member-state outages in actionSucceed=false / errorWrappers
        if (!res.ok || j.actionSucceed === false || (Array.isArray(j.errorWrappers) && j.errorWrappers.length > 0)) {
          const errCode = j.errorWrappers?.[0]?.error || `HTTP_${res.status}`;
          return {
            ...local,
            live_registry_verified: false,
            registry_status: "UNAVAILABLE",
            vies_error: errCode,
            verdict: "UNAVAILABLE",
            reason: `Syntax is valid for ${cc}, but the official EU VIES member-state service returned '${errCode}'. Do NOT treat this as invalid; retry shortly.`,
            source: { name: "EU Commission VIES REST API", url: "https://ec.europa.eu/taxation_customs/vies/" },
          };
        }

        const isValid = Boolean(j.valid);
        return {
          ...local,
          live_registry_verified: true,
          registry_status: isValid ? "VERIFIED_ACTIVE" : "NOT_REGISTERED",
          verdict: isValid ? "PASS" : "FAIL",
          registered_name: j.name && j.name !== "---" ? j.name.trim() : null,
          registered_address: j.address && j.address !== "---" ? j.address.trim() : null,
          request_date: j.requestDate || new Date().toISOString(),
          request_identifier: j.requestIdentifier || null,
          reason: isValid
            ? `Active EU VAT registration confirmed live via EU Commission VIES (${j.name && j.name !== "---" ? j.name.trim() : cc + num}).`
            : `VAT number ${cc}${num} is not actively registered in the EU VIES database.`,
          source: {
            name: "EU Commission VIES REST API",
            as_of: j.requestDate || new Date().toISOString(),
            url: "https://ec.europa.eu/taxation_customs/vies/",
          },
        };
      } catch (err) {
        return {
          ...local,
          live_registry_verified: false,
          registry_status: "UNAVAILABLE",
          verdict: "UNAVAILABLE",
          reason: `Syntax is valid for ${cc}, but EU VIES timed out (${err?.message || "network error"}). Retry shortly.`,
          source: { name: "EU Commission VIES REST API", url: "https://ec.europa.eu/taxation_customs/vies/" },
        };
      }
    },
    (d) => d && d.live_registry_verified === true
  );
}

async function loadSecIndex(env) {
  const now = Date.now();
  if (memSecIndex && now - memSecLoadedAt < 6 * 3600 * 1000) return memSecIndex;
  const cache = typeof caches !== "undefined" && caches.default ? caches.default : null;
  const cacheReq = cache ? new Request("https://kyb.soupup.ai/__r2_cache/sec-tickers.json", { method: "GET" }) : null;
  if (cache && cacheReq) {
    try {
      const hit = await cache.match(cacheReq);
      if (hit) {
        memSecIndex = await hit.json();
        memSecLoadedAt = now;
        return memSecIndex;
      }
    } catch {}
  }
  if (!env.DATA_BUCKET) return null;
  try {
    const obj = await env.DATA_BUCKET.get("sec-tickers.json");
    if (!obj) return null;
    const text = await obj.text();
    if (cache && cacheReq) {
      try {
        await cache.put(
          cacheReq,
          new Response(text, {
            status: 200,
            headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=21600" },
          })
        );
      } catch {}
    }
    memSecIndex = JSON.parse(text);
    memSecLoadedAt = now;
    return memSecIndex;
  } catch {
    return null;
  }
}

export async function lookupSecEntity(env, { query = "", ticker = "", cik = "" }) {
  let resolvedCik = String(cik || "").replace(/[^0-9]/g, "");
  let matchedRow = null;

  if (!resolvedCik) {
    const idx = await loadSecIndex(env);
    if (!idx) {
      return { found: false, registry_status: "UNAVAILABLE", reason: "SEC ticker index not loaded." };
    }
    const tk = String(ticker || "").trim().toUpperCase();
    if (tk && idx.t[tk] !== undefined) {
      matchedRow = idx.r[idx.t[tk]];
    }
    if (!matchedRow && query) {
      const qUpper = String(query).trim().toUpperCase();
      if (/^[A-Z]{1,5}$/.test(qUpper) && idx.t[qUpper] !== undefined) {
        matchedRow = idx.r[idx.t[qUpper]];
      }
      if (!matchedRow) {
        const n1 = normalizeForLookup(query, false);
        const n2 = normalizeForLookup(query, true);
        const hitIdx = idx.n[n1] ?? idx.n[n2];
        if (hitIdx !== undefined) matchedRow = idx.r[hitIdx];
      }
    }
    if (!matchedRow) {
      return { found: false, registry_status: "NOT_FOUND", reason: "No matching US SEC public issuer found." };
    }
    resolvedCik = matchedRow[0];
  }

  const cik10 = resolvedCik.padStart(10, "0");
  const cacheUrl = `https://kyb.soupup.ai/__cache/sec/cik/${cik10}`;

  return edgeCachedJson(
    cacheUrl,
    86400,
    async () => {
      try {
        const res = await fetchJsonWithTimeout(`https://data.sec.gov/submissions/CIK${cik10}.json`, {
          headers: { "User-Agent": UA, Accept: "application/json" },
        });
        if (!res.ok || !res.json) {
          return {
            found: Boolean(matchedRow),
            registry_status: "UNAVAILABLE",
            cik: cik10,
            name: matchedRow?.[2] || null,
            ticker: matchedRow?.[1] || null,
            reason: `SEC EDGAR returned HTTP ${res.status}.`,
          };
        }
        const d = res.json;
        const einRaw = String(d.ein || "").replace(/[^0-9]/g, "");
        return {
          found: true,
          registry_status: "VERIFIED",
          cik: cik10,
          name: d.name || matchedRow?.[2] || "",
          ein: einRaw.length === 9 ? `${einRaw.slice(0, 2)}-${einRaw.slice(2)}` : null,
          entity_type: d.entityType || null,
          sic: d.sic || null,
          sic_description: d.sicDescription || null,
          state_of_incorporation: d.stateOfIncorporation || null,
          tickers: d.tickers || (matchedRow?.[1] ? [matchedRow[1]] : []),
          exchanges: d.exchanges || [],
          fiscal_year_end: d.fiscalYearEnd || null,
          business_address: d.addresses?.business || null,
          source: {
            name: "US SEC EDGAR",
            url: `https://www.sec.gov/edgar/browse/?CIK=${cik10}`,
          },
        };
      } catch (err) {
        return {
          found: false,
          registry_status: "UNAVAILABLE",
          cik: cik10,
          reason: `SEC EDGAR lookup failed: ${err?.message || "timeout"}`,
        };
      }
    },
    (d) => d && d.registry_status === "VERIFIED"
  );
}
