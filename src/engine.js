// Unified KYB, Legal Entity, Tax/Bank ID & Sanctions verification engine
// Shared identically by MCP tools, REST API, and interactive Web UI.

import { detectIdType, validateLocalId } from "./validators.js";
import { checkEuVatLive, lookupGleifByLei, lookupSecEntity, searchGleifByName } from "./registries.js";
import { screenSanctions } from "./sanctions.js";

const COMPLIANCE_NOTICE =
  "Informational primary-source lookup (GLEIF CC0, EU VIES, US SEC EDGAR, US OFAC, UNSC, EU FSF). Not legal or formal KYC/AML certification; verify high-risk matches with qualified compliance counsel.";

async function makeReceiptId(payload) {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  return `kyb_${hex.slice(0, 16)}`;
}

export async function runValidateTaxOrBankId({ id, id_type = "AUTO", country = "", live_vies = true }) {
  const checkedAt = new Date().toISOString();
  const raw = String(id || "").trim();
  if (!raw) {
    return {
      verdict: "FAIL",
      reason: "Missing required field 'id'.",
      checked_at: checkedAt,
      compliance_notice: COMPLIANCE_NOTICE,
    };
  }

  const resolvedType =
    id_type && String(id_type).toUpperCase() !== "AUTO"
      ? String(id_type).toUpperCase().replace(/[\s-]+/g, "_")
      : detectIdType(raw, country);

  let result;
  if ((resolvedType === "EU_VAT" || resolvedType === "VAT") && live_vies !== false) {
    result = await checkEuVatLive(raw, country);
  } else {
    result = validateLocalId(raw, resolvedType, country);
    result.live_registry_verified = false;
    result.registry_status = result.syntax_valid ? "CHECKSUM_ONLY" : "INVALID_SYNTAX";
  }

  const receipt_id = await makeReceiptId({ fn: "validate_tax_or_bank_id", id: result.normalized || raw, verdict: result.verdict, checkedAt });
  return {
    ...result,
    receipt_id,
    checked_at: checkedAt,
    compliance_notice: COMPLIANCE_NOTICE,
  };
}

export async function runVerifyLegalEntity(env, { lei = "", company_name = "", ticker = "", cik = "", country = "", include_ownership = false }) {
  const checkedAt = new Date().toISOString();
  if (!lei && !company_name && !ticker && !cik) {
    return {
      verdict: "FAIL",
      reason: "Provide at least one of: lei, company_name, ticker, or cik.",
      checked_at: checkedAt,
      compliance_notice: COMPLIANCE_NOTICE,
    };
  }

  const tasks = [];
  if (lei) {
    tasks.push(lookupGleifByLei(lei, Boolean(include_ownership)).then((r) => ["gleif", r]));
  } else if (company_name) {
    tasks.push(searchGleifByName(company_name, country, 5).then((r) => ["gleif", r]));
  } else {
    tasks.push(Promise.resolve(["gleif", null]));
  }

  const shouldCheckSec = Boolean(ticker || cik || !country || String(country).toUpperCase() === "US");
  if (shouldCheckSec && (ticker || cik || company_name)) {
    tasks.push(lookupSecEntity(env, { query: company_name, ticker, cik }).then((r) => ["sec", r]));
  } else {
    tasks.push(Promise.resolve(["sec", null]));
  }

  const results = Object.fromEntries(await Promise.all(tasks));
  const gleif = results.gleif;
  const sec = results.sec;

  // If GLEIF found by name AND include_ownership was requested, enrich top match's ownership tree
  if (!lei && include_ownership && gleif?.top_match?.lei) {
    const detailed = await lookupGleifByLei(gleif.top_match.lei, true);
    if (detailed?.ownership) gleif.ownership = detailed.ownership;
  }

  let verdict = "REVIEW";
  if (gleif?.verdict === "PASS" || sec?.registry_status === "VERIFIED") verdict = "PASS";
  if (gleif?.verdict === "FAIL") verdict = "FAIL";
  if (!gleif?.found && !sec?.found && (gleif?.registry_status === "UNAVAILABLE" || sec?.registry_status === "UNAVAILABLE")) {
    verdict = "UNAVAILABLE";
  }

  const sources = [];
  if (gleif?.source) sources.push(gleif.source);
  if (sec?.source) sources.push(sec.source);

  const receipt_id = await makeReceiptId({ fn: "verify_legal_entity", lei, company_name, ticker, cik, verdict, checkedAt });
  return {
    verdict,
    gleif,
    sec_edgar: sec,
    sources,
    receipt_id,
    checked_at: checkedAt,
    compliance_notice: COMPLIANCE_NOTICE,
  };
}

export async function runScreenSanctions(env, params) {
  const checkedAt = new Date().toISOString();
  const res = await screenSanctions(env, params);
  const receipt_id = await makeReceiptId({ fn: "screen_sanctions", query: res.query, verdict: res.verdict, checkedAt });
  return {
    ...res,
    receipt_id,
    checked_at: checkedAt,
    compliance_notice: COMPLIANCE_NOTICE,
  };
}

export async function runVerifyCompanyKyb(env, input) {
  const checkedAt = new Date().toISOString();
  const {
    company_name = "",
    lei = "",
    tax_id = "",
    tax_id_type = "AUTO",
    iban = "",
    country = "",
    ticker = "",
    include_ownership = false,
  } = input || {};

  if (!company_name && !lei && !tax_id && !iban && !ticker) {
    return {
      verdict: "FAIL",
      reason: "Provide at least one identifier (company_name, lei, tax_id, iban, or ticker).",
      checked_at: checkedAt,
      compliance_notice: COMPLIANCE_NOTICE,
    };
  }

  const [entityRes, taxRes, ibanRes] = await Promise.all([
    lei || company_name || ticker
      ? runVerifyLegalEntity(env, { lei, company_name, ticker, country, include_ownership })
      : Promise.resolve(null),
    tax_id
      ? runValidateTaxOrBankId({ id: tax_id, id_type: tax_id_type, country, live_vies: true })
      : Promise.resolve(null),
    iban
      ? runValidateTaxOrBankId({ id: iban, id_type: "IBAN", country })
      : Promise.resolve(null),
  ]);

  // Screen the best available official legal name (preferring user input, plus GLEIF/VIES official name if different)
  const namesToScreen = new Set();
  if (company_name) namesToScreen.add(company_name.trim());
  const gleifName = entityRes?.gleif?.entity?.legal_name || entityRes?.gleif?.top_match?.legal_name;
  if (gleifName) namesToScreen.add(gleifName.trim());
  if (taxRes?.registered_name) namesToScreen.add(taxRes.registered_name.trim());

  let sanctionsRes = null;
  if (namesToScreen.size > 0) {
    const primaryQuery = [...namesToScreen][0];
    sanctionsRes = await screenSanctions(env, { query: primaryQuery, entity_type: "entity", min_score: 0.82, max_results: 5 });
    // If registry resolved a different official name and primary passed, screen the official name too
    for (const altName of [...namesToScreen].slice(1)) {
      if (sanctionsRes.verdict === "FAIL") break;
      const altCheck = await screenSanctions(env, { query: altName, entity_type: "entity", min_score: 0.82, max_results: 5 });
      if (altCheck.highest_score > sanctionsRes.highest_score) sanctionsRes = altCheck;
    }
  }

  // Deterministic composite verdict: FAIL > REVIEW > UNAVAILABLE > PASS
  const flags = [];
  const verdicts = [];

  if (sanctionsRes) {
    verdicts.push(sanctionsRes.verdict);
    if (sanctionsRes.verdict === "FAIL") flags.push(`SANCTIONS_HIT: ${sanctionsRes.matches?.[0]?.source} (${sanctionsRes.matches?.[0]?.matched_name})`);
    else if (sanctionsRes.verdict === "REVIEW") flags.push(`SANCTIONS_FUZZY_MATCH: ${sanctionsRes.matches?.[0]?.matched_name}`);
    else if (sanctionsRes.verdict === "UNAVAILABLE") flags.push("SANCTIONS_INDEX_UNAVAILABLE");
  }
  if (taxRes) {
    verdicts.push(taxRes.verdict);
    if (taxRes.verdict === "FAIL") flags.push(`TAX_ID_INVALID: ${taxRes.id_type} (${taxRes.reason})`);
    else if (taxRes.verdict === "UNAVAILABLE") flags.push(`TAX_REGISTRY_UNAVAILABLE: ${taxRes.vies_error || "VIES"}`);
  }
  if (ibanRes) {
    verdicts.push(ibanRes.verdict);
    if (ibanRes.verdict === "FAIL") flags.push(`IBAN_INVALID: ${ibanRes.reason}`);
  }
  if (entityRes) {
    verdicts.push(entityRes.verdict);
    const regSt = entityRes.gleif?.entity?.registration_status || entityRes.gleif?.top_match?.registration_status;
    if (regSt === "LAPSED") flags.push("LEI_REGISTRATION_LAPSED");
    if (entityRes.verdict === "FAIL") flags.push("LEGAL_ENTITY_INACTIVE_OR_INVALID");
    else if (entityRes.verdict === "REVIEW" && !entityRes.gleif?.found && !entityRes.sec_edgar?.found) {
      flags.push("NO_LEI_OR_SEC_RECORD_FOUND");
    }
  }

  let verdict = "PASS";
  if (verdicts.includes("FAIL")) verdict = "FAIL";
  else if (verdicts.includes("REVIEW")) verdict = "REVIEW";
  else if (verdicts.includes("UNAVAILABLE")) verdict = "UNAVAILABLE";

  const sources = [];
  if (entityRes?.sources) sources.push(...entityRes.sources);
  if (taxRes?.source) sources.push(taxRes.source);
  if (sanctionsRes?.sources) {
    sources.push({
      name: "US OFAC (SDN + Non-SDN) + UNSC + EU FSF",
      as_of: sanctionsRes.dataset_as_of,
      screened_records: sanctionsRes.screened_records,
    });
  }

  const receipt_id = await makeReceiptId({ fn: "verify_company_kyb", company_name, lei, tax_id, iban, verdict, checkedAt });

  return {
    verdict,
    risk_flags: flags,
    summary: {
      resolved_legal_name: gleifName || taxRes?.registered_name || entityRes?.sec_edgar?.name || company_name || null,
      lei: entityRes?.gleif?.entity?.lei || entityRes?.gleif?.top_match?.lei || null,
      sec_ein: entityRes?.sec_edgar?.ein || null,
      tax_id_status: taxRes ? `${taxRes.verdict} (${taxRes.registry_status})` : null,
      iban_status: ibanRes ? ibanRes.verdict : null,
      sanctions_status: sanctionsRes ? `${sanctionsRes.verdict} (${sanctionsRes.match_count} hits)` : null,
    },
    checks: {
      legal_entity: entityRes,
      tax_id: taxRes,
      iban: ibanRes,
      sanctions: sanctionsRes,
    },
    sources,
    receipt_id,
    checked_at: checkedAt,
    compliance_notice: COMPLIANCE_NOTICE,
  };
}

export async function runBatchVerifyVendors(env, { vendors = [], isPro = false }) {
  const checkedAt = new Date().toISOString();
  if (!Array.isArray(vendors) || vendors.length === 0) {
    return { verdict: "FAIL", reason: "Provide a non-empty 'vendors' array.", checked_at: checkedAt };
  }
  const cap = isPro ? 50 : 5;
  const truncated = vendors.length > cap;
  const slice = vendors.slice(0, cap);

  // Run with bounded concurrency (5 at a time) to respect upstream VIES/GLEIF rate limits
  const results = [];
  for (let i = 0; i < slice.length; i += 5) {
    const chunk = slice.slice(i, i + 5);
    const chunkRes = await Promise.all(
      chunk.map(async (v, idx) => {
        const r = await runVerifyCompanyKyb(env, v);
        return {
          index: i + idx,
          input: v,
          verdict: r.verdict,
          risk_flags: r.risk_flags,
          summary: r.summary,
          receipt_id: r.receipt_id,
        };
      })
    );
    results.push(...chunkRes);
  }

  const counts = { PASS: 0, REVIEW: 0, FAIL: 0, UNAVAILABLE: 0 };
  for (const r of results) counts[r.verdict] = (counts[r.verdict] || 0) + 1;

  return {
    total_submitted: vendors.length,
    total_processed: results.length,
    truncated_at_tier_limit: truncated,
    tier_limit: cap,
    upgrade_hint: truncated ? "Free tier processes up to 5 vendors/call. Pass a SoupUp API key via Authorization: Bearer <key> (https://pay.soupup.ai) for up to 50 vendors/call." : null,
    counts,
    results,
    checked_at: checkedAt,
    compliance_notice: COMPLIANCE_NOTICE,
  };
}
