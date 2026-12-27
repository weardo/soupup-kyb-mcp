// Sub-10ms Triple-Jurisdiction Sanctions Screener (US OFAC SDN/Non-SDN + UNSC + EU FSF)
// Reads pre-indexed compact JSON from Cloudflare R2 once per isolate (0 D1 reads).

const LEGAL_SUFFIXES = new Set([
  "llc", "ltd", "limited", "inc", "incorporated", "corp", "corporation",
  "co", "company", "plc", "gmbh", "ag", "sa", "sarl", "sas", "bv", "nv",
  "srl", "spa", "pvt", "private", "llp", "lp", "jsc", "ojsc", "cjsc",
  "pjsc", "ooo", "zao", "ao", "fze", "fzco", "dmcc", "pte", "sdn", "bhd",
  "holdings", "holding", "group", "international", "intl", "enterprises",
  "enterprise", "services", "solutions", "trading", "industries", "global",
]);

const STOP_TOKENS = new Set([
  ...LEGAL_SUFFIXES,
  "the", "of", "and", "for", "de", "la", "el", "al", "bin", "ibn", "abu",
  "bank", "general", "national", "state", "ministry", "public",
  "united", "arab", "republic", "islamic", "peoples", "central", "commercial",
  "export", "import", "investment", "investments", "development", "capital",
]);

const TYPE_LABELS = { e: "entity", i: "individual", v: "vessel", a: "aircraft" };

const SHARD_CACHE_TTL_MS = 6 * 3600 * 1000;
const memShards = new Map(); // bucket -> { ts, data }
let memMetaCache = { ts: 0, data: null };
let memSanctionsIndex = null;
let memLoadedAt = 0;

function shardKey(text) {
  if (!text) return "0";
  const ch = text[0].toLowerCase();
  return ch >= "a" && ch <= "z" ? ch : "0";
}

async function readR2JsonEdgeCached(env, r2Key, ttlSec = 21600) {
  const cache = typeof caches !== "undefined" && caches.default ? caches.default : null;
  const cacheReq = cache ? new Request(`https://kyb.soupup.ai/__r2_cache/${r2Key}`, { method: "GET" }) : null;
  if (cache && cacheReq) {
    try {
      const hit = await cache.match(cacheReq);
      if (hit) return await hit.json();
    } catch {}
  }
  if (!env.DATA_BUCKET) return null;
  try {
    const obj = await env.DATA_BUCKET.get(r2Key);
    if (!obj) return null;
    const text = await obj.text();
    if (cache && cacheReq) {
      try {
        await cache.put(
          cacheReq,
          new Response(text, {
            status: 200,
            headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${ttlSec}` },
          })
        );
      } catch {}
    }
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function loadShard(env, bucket) {
  const now = Date.now();
  const hit = memShards.get(bucket);
  if (hit && now - hit.ts < SHARD_CACHE_TTL_MS) return hit.data;
  const data = await readR2JsonEdgeCached(env, `shards/s_${bucket}.json`, 21600);
  if (data) {
    if (memShards.size >= 16) {
      const oldest = memShards.keys().next().value;
      if (oldest) memShards.delete(oldest);
    }
    memShards.set(bucket, { ts: now, data });
  }
  return data;
}

export function normalizeSanctionsName(raw, stripLegal = false) {
  let s = String(raw || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!s) return "";
  if (stripLegal) {
    const toks = s.split(" ").filter(Boolean);
    if (toks.length > 1) {
      const stripped = toks.filter((t) => !LEGAL_SUFFIXES.has(t));
      if (stripped.length) s = stripped.join(" ");
    }
  }
  return s;
}

function getQueryTokens(norm) {
  const toks = norm.split(" ").filter((t) => t.length >= 2);
  const distinctive = toks.filter((t) => !STOP_TOKENS.has(t));
  return distinctive.length ? distinctive : toks;
}

function bigrams(str) {
  const s = ` ${str} `;
  const set = new Set();
  for (let i = 0; i < s.length - 1; i++) set.add(s.slice(i, i + 2));
  return set;
}

function diceSimilarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const ba = bigrams(a);
  const bb = bigrams(b);
  let inter = 0;
  for (const g of ba) if (bb.has(g)) inter++;
  return (2 * inter) / (ba.size + bb.size);
}

function tokenOverlapScore(qNorm, cNorm) {
  if (!qNorm || !cNorm) return 0;
  if (qNorm === cNorm) return 1.0;

  const qToks = qNorm.split(" ").filter(Boolean);
  const cToks = cNorm.split(" ").filter(Boolean);
  const qSet = new Set(qToks);
  const cSet = new Set(cToks);

  let shared = 0;
  for (const t of qSet) if (cSet.has(t)) shared++;

  // Guard against generic single-word false positives (e.g., querying "Bank" or "Apple")
  if (qSet.size === 1 && cSet.size > 1) {
    const only = qToks[0];
    if (only.length < 5 || STOP_TOKENS.has(only)) return 0;
    return shared === 1 ? 0.65 * (only.length / cNorm.length) : 0;
  }

  const jaccard = shared / (qSet.size + cSet.size - shared);
  const dice = diceSimilarity(qNorm, cNorm);

  // Full token containment when both sides have >= 2 tokens (e.g. "Banco Nacional de Cuba" vs "Banco Nacional de Cuba SA")
  let containBoost = 0;
  if (qSet.size >= 2 && shared === qSet.size && cSet.size <= qSet.size + 2) {
    containBoost = 0.12;
  }

  return Math.min(0.99, Math.max(dice * 0.65 + jaccard * 0.35 + containBoost, shared === qSet.size && shared === cSet.size ? 0.99 : 0));
}

export async function loadSanctionsIndex(env) {
  const now = Date.now();
  if (memSanctionsIndex && now - memLoadedAt < SHARD_CACHE_TTL_MS) return memSanctionsIndex;
  const data = await readR2JsonEdgeCached(env, "sanctions-index.json", 21600);
  if (data) {
    memSanctionsIndex = data;
    memLoadedAt = now;
  }
  return memSanctionsIndex;
}

export async function loadDatasetMeta(env) {
  const now = Date.now();
  if (memMetaCache.data && now - memMetaCache.ts < 900 * 1000) return memMetaCache.data;
  const data = await readR2JsonEdgeCached(env, "meta.json", 1800);
  if (data) memMetaCache = { ts: now, data };
  return data;
}

export async function screenSanctions(env, { query, entity_type = "any", min_score = 0.82, max_results = 10 }) {
  const raw = String(query || "").trim();
  if (raw.length < 2) {
    return {
      query: raw,
      verdict: "FAIL",
      reason: "Query must be at least 2 characters.",
      matches: [],
    };
  }

  const qFull = normalizeSanctionsName(raw, false);
  const qStripped = normalizeSanctionsName(raw, true);
  const threshold = Math.max(0.7, Math.min(1.0, Number(min_score) || 0.82));
  const limit = Math.max(1, Math.min(25, Number(max_results) || 10));
  const wantType = String(entity_type || "any").toLowerCase();
  const qToks = getQueryTokens(qStripped || qFull);

  // Fast sharded path: load ONLY the 1-4 edge-cached prefix shards needed (~200-500 KB total vs 7.5 MB!)
  const neededBuckets = new Set();
  if (qFull) neededBuckets.add(shardKey(qFull));
  if (qStripped) neededBuckets.add(shardKey(qStripped));
  for (const tok of qToks.slice(0, 4)) neededBuckets.add(shardKey(tok));

  const loadedShards = (
    await Promise.all([...neededBuckets].slice(0, 4).map((b) => loadShard(env, b)))
  ).filter(Boolean);

  // Fallback to monolithic index if shards are not yet uploaded
  const indexes = loadedShards.length ? loadedShards : [await loadSanctionsIndex(env)].filter(Boolean);
  if (!indexes.length) {
    return {
      query: raw,
      verdict: "UNAVAILABLE",
      reason: "Sanctions dataset is temporarily unavailable in R2.",
      matches: [],
    };
  }

  const metaRef = indexes[0];
  const scoredById = new Map();

  for (const idx of indexes) {
    if (!idx.r) continue;
    const candidateHits = new Map();
    for (const key of new Set([qFull, qStripped])) {
      const exactList = idx.e?.[key];
      if (exactList) {
        for (const recIdx of exactList) candidateHits.set(recIdx, 99);
      }
    }
    for (const tok of qToks) {
      const posting = idx.i?.[tok];
      if (!posting) continue;
      for (const recIdx of posting) {
        candidateHits.set(recIdx, (candidateHits.get(recIdx) || 0) + 1);
      }
    }

    const sortedCands = [...candidateHits.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 200);

    for (const [recIdx] of sortedCands) {
      const rec = idx.r[recIdx];
      if (!rec) continue;
      const [id, src, tChar, prog, primaryName, aliases] = rec;
      const recType = TYPE_LABELS[tChar] || "entity";
      if (wantType !== "any" && wantType !== recType) continue;

      let bestScore = 0;
      let bestMatchedName = primaryName;
      let isAliasMatch = false;

      const allNames = [primaryName, ...(aliases || [])];
      for (let i = 0; i < allNames.length; i++) {
        const nm = allNames[i];
        const nFull = normalizeSanctionsName(nm, false);
        const nStrip = normalizeSanctionsName(nm, true);
        const s = Math.max(tokenOverlapScore(qFull, nFull), tokenOverlapScore(qStripped, nStrip));
        if (s > bestScore) {
          bestScore = s;
          bestMatchedName = nm;
          isAliasMatch = i > 0;
        }
        if (bestScore >= 1.0) break;
      }

      if (bestScore >= threshold) {
        const rounded = Number(bestScore.toFixed(3));
        const prev = scoredById.get(id);
        if (!prev || rounded > prev.match_score) {
          scoredById.set(id, {
            list_id: id,
            source: src,
            entity_type: recType,
            program: prog || null,
            primary_name: primaryName,
            matched_name: bestMatchedName,
            matched_via_alias: isAliasMatch,
            match_score: rounded,
            source_url: metaRef.sources?.[src]?.url || null,
          });
        }
      }
    }
  }

  const topMatches = [...scoredById.values()]
    .sort((a, b) => b.match_score - a.match_score)
    .slice(0, limit);
  const highest = topMatches[0]?.match_score || 0;

  let verdict = "PASS";
  let reason = `No matches >= ${threshold} across US OFAC (SDN + Non-SDN), UN Security Council, and EU Financial Sanctions (${metaRef.count.toLocaleString()} screened records).`;
  if (highest >= 0.92) {
    verdict = "FAIL";
    reason = `High-confidence sanctions match (${highest}) on ${topMatches[0].source}: "${topMatches[0].matched_name}" (${topMatches[0].program || "Sanctioned"}).`;
  } else if (topMatches.length > 0) {
    verdict = "REVIEW";
    reason = `Potential fuzzy sanctions match (${highest}) on ${topMatches[0].source}: "${topMatches[0].matched_name}". Manual compliance review required.`;
  }

  return {
    query: raw,
    normalized_query: qStripped || qFull,
    verdict,
    highest_score: highest,
    match_count: topMatches.length,
    matches: topMatches,
    screened_records: metaRef.count,
    shards_queried: loadedShards.length || 0,
    lists_covered: ["OFAC_SDN", "OFAC_CONS", "UN_SC", "EU_FSF"],
    dataset_as_of: metaRef.generated_at,
    sources: metaRef.sources,
    reason,
  };
}
