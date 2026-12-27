#!/usr/bin/env python3
"""
Download, normalize, deduplicate, and index official public KYB & Sanctions datasets
into compact edge-ready JSON files and optionally upload to Cloudflare R2 (`soupup-kyb-data`).

Primary Sources (100% official public government/international feeds):
  1. US Treasury OFAC SDN + Aliases + Consolidated Non-SDN
  2. UN Security Council Consolidated Sanctions List (XML)
  3. EU Consolidated Financial Sanctions List (FSF CSV)
  4. US SEC EDGAR Public Companies (company_tickers.json)

Usage:
  python3 scripts/sync-datasets.py            # build into /tmp/soupup-kyb-data
  python3 scripts/sync-datasets.py --upload   # build + upload to R2 (--remote)
"""

import csv
import io
import json
import os
import re
import subprocess
import sys
import unicodedata
import urllib.request
import xml.etree.ElementTree as ET
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = Path("/tmp/soupup-kyb-data")
BUCKET = "soupup-kyb-data"
UA = "Mozilla/5.0 (compatible; SoupUpKYB/1.0; +https://kyb.soupup.ai; contact=abhishek@soupup.ai)"
SEC_UA = "SoupUpKYB/1.0 (abhishek@soupup.ai)"

URLS = {
    "ofac_sdn": "https://sanctionslistservice.ofac.treas.gov/api/PublicationPreview/exports/SDN.CSV",
    "ofac_alt": "https://sanctionslistservice.ofac.treas.gov/api/PublicationPreview/exports/ALT.CSV",
    "ofac_cons": "https://sanctionslistservice.ofac.treas.gov/api/PublicationPreview/exports/CONS_PRIM.CSV",
    "un_xml": "https://scsanctions.un.org/resources/xml/en/consolidated.xml",
    "eu_fsf": "https://webgate.ec.europa.eu/fsd/fsf/public/files/csvFullSanctionsList_1_1/content?token=dG9rZW4tMjAxNw",
    "sec_tickers": "https://www.sec.gov/files/company_tickers.json",
}

LEGAL_SUFFIXES = {
    "llc", "ltd", "limited", "inc", "incorporated", "corp", "corporation",
    "co", "company", "plc", "gmbh", "ag", "sa", "sarl", "sas", "bv", "nv",
    "srl", "spa", "pvt", "private", "llp", "lp", "jsc", "ojsc", "cjsc",
    "pjsc", "ooo", "zao", "ao", "fze", "fzco", "dmcc", "pte", "sdn", "bhd",
    "holdings", "holding", "group", "international", "intl", "enterprises",
    "enterprise", "services", "solutions", "trading", "industries", "global",
}

STOP_TOKENS = LEGAL_SUFFIXES | {
    "the", "of", "and", "for", "de", "la", "el", "al", "bin", "ibn", "abu",
    "bank", "company", "general", "national", "state", "ministry", "public",
    "united", "arab", "republic", "islamic", "peoples", "central", "commercial",
    "export", "import", "investment", "investments", "development", "capital",
}


def fetch_bytes(url: str, ua: str = UA, timeout: int = 90) -> bytes:
    cmd = ["curl", "-sS", "-L", "--compressed", "--max-time", str(timeout), "-A", ua, url]
    res = subprocess.run(cmd, check=True, capture_output=True)
    return res.stdout


def normalize_name(raw: str, strip_legal: bool = False) -> str:
    if not raw:
        return ""
    s = unicodedata.normalize("NFKD", str(raw))
    s = "".join(ch for ch in s if not unicodedata.combining(ch))
    s = s.lower()
    s = re.sub(r"[^a-z0-9\s]+", " ", s)
    toks = [t for t in s.split() if t]
    if strip_legal and len(toks) > 1:
        stripped = [t for t in toks if t not in LEGAL_SUFFIXES]
        if stripped:
            toks = stripped
    return " ".join(toks)


def index_tokens(norm: str) -> list[str]:
    toks = [t for t in norm.split() if len(t) >= 2]
    distinctive = [t for t in toks if t not in STOP_TOKENS]
    return distinctive if distinctive else toks


def parse_ofac() -> tuple[list[dict], str]:
    print("[sync] Fetching OFAC SDN, ALT, CONS_PRIM...")
    sdn_raw = fetch_bytes(URLS["ofac_sdn"]).decode("utf-8", errors="replace")
    alt_raw = fetch_bytes(URLS["ofac_alt"]).decode("utf-8", errors="replace")
    cons_raw = fetch_bytes(URLS["ofac_cons"]).decode("utf-8", errors="replace")

    alts_by_id: dict[str, set[str]] = defaultdict(set)
    for row in csv.reader(io.StringIO(alt_raw)):
        if len(row) >= 4:
            ent_id = row[0].strip()
            alt_name = row[3].strip()
            if ent_id and alt_name and alt_name != "-0-":
                alts_by_id[ent_id].add(alt_name)

    records = []

    def add_csv(raw_text: str, list_tag: str):
        for row in csv.reader(io.StringIO(raw_text)):
            if len(row) < 4:
                continue
            ent_id = row[0].strip()
            name = row[1].strip()
            raw_type = row[2].strip().lower()
            program = row[3].strip()
            if not ent_id or not name or name == "-0-":
                continue
            etype = "individual" if "individual" in raw_type else ("vessel" if "vessel" in raw_type else ("aircraft" if "aircraft" in raw_type else "entity"))
            if raw_type == "-0-":
                etype = "entity"
            aliases = sorted(a for a in alts_by_id.get(ent_id, set()) if a != name)[:12]
            records.append({
                "id": f"{list_tag}:{ent_id}",
                "src": list_tag,
                "t": etype[0],  # e=entity, i=individual, v=vessel, a=aircraft
                "p": "" if program == "-0-" else program[:80],
                "n": name[:160],
                "a": [a[:140] for a in aliases],
            })

    add_csv(sdn_raw, "OFAC_SDN")
    add_csv(cons_raw, "OFAC_CONS")
    as_of = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    print(f"[sync] OFAC parsed: {len(records)} records")
    return records, as_of


def parse_un() -> tuple[list[dict], str]:
    print("[sync] Fetching UN Security Council Consolidated XML...")
    raw = fetch_bytes(URLS["un_xml"])
    root = ET.fromstring(raw)
    as_of = (root.attrib.get("dateGenerated") or "")[:10] or datetime.now(timezone.utc).strftime("%Y-%m-%d")
    records = []

    def txt(el, tag):
        c = el.find(tag)
        return (c.text or "").strip() if c is not None and c.text else ""

    for ind in root.findall("./INDIVIDUALS/INDIVIDUAL"):
        did = txt(ind, "DATAID")
        ref = txt(ind, "REFERENCE_NUMBER") or did
        parts = [txt(ind, k) for k in ("FIRST_NAME", "SECOND_NAME", "THIRD_NAME", "FOURTH_NAME")]
        name = " ".join(p for p in parts if p).strip()
        if not name:
            continue
        prog = txt(ind, "UN_LIST_TYPE")
        aliases = []
        for al in ind.findall("INDIVIDUAL_ALIAS"):
            an = txt(al, "ALIAS_NAME")
            if an and an != name and an not in aliases:
                aliases.append(an[:140])
        records.append({
            "id": f"UN:{ref}",
            "src": "UN_SC",
            "t": "i",
            "p": prog[:60],
            "n": name[:160],
            "a": aliases[:10],
        })

    for ent in root.findall("./ENTITIES/ENTITY"):
        did = txt(ent, "DATAID")
        ref = txt(ent, "REFERENCE_NUMBER") or did
        name = txt(ent, "FIRST_NAME")
        if not name:
            continue
        prog = txt(ent, "UN_LIST_TYPE")
        aliases = []
        for al in ent.findall("ENTITY_ALIAS"):
            an = txt(al, "ALIAS_NAME")
            if an and an != name and an not in aliases:
                aliases.append(an[:140])
        records.append({
            "id": f"UN:{ref}",
            "src": "UN_SC",
            "t": "e",
            "p": prog[:60],
            "n": name[:160],
            "a": aliases[:10],
        })

    print(f"[sync] UN SC parsed: {len(records)} records (as_of={as_of})")
    return records, as_of


def parse_eu_fsf() -> tuple[list[dict], str]:
    print("[sync] Fetching EU FSF CSV...")
    raw = fetch_bytes(URLS["eu_fsf"]).decode("utf-8-sig", errors="replace")
    reader = csv.DictReader(io.StringIO(raw), delimiter=";")
    grouped: dict[str, dict] = {}
    as_of = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    for row in reader:
        gen_date = (row.get("fileGenerationDate") or "").strip()
        if gen_date and "/" in gen_date and as_of == datetime.now(timezone.utc).strftime("%Y-%m-%d"):
            parts = gen_date.split("/")
            if len(parts) == 3:
                as_of = f"{parts[2]}-{parts[1].zfill(2)}-{parts[0].zfill(2)}"

        lid = (row.get("Entity_LogicalId") or "").strip()
        if not lid:
            continue
        ref = (row.get("Entity_EU_ReferenceNumber") or lid).strip()
        cls = (row.get("Entity_SubjectType_ClassificationCode") or "").strip().lower()
        etype = "i" if cls == "person" else "e"
        prog = (row.get("Entity_Regulation_Programme") or "").strip()
        whole = (row.get("NameAlias_WholeName") or "").strip()
        if not whole:
            parts = [(row.get(k) or "").strip() for k in ("NameAlias_FirstName", "NameAlias_MiddleName", "NameAlias_LastName")]
            whole = " ".join(p for p in parts if p).strip()

        rec = grouped.get(lid)
        if rec is None:
            rec = {
                "id": f"EU:{ref}",
                "src": "EU_FSF",
                "t": etype,
                "p": prog[:60],
                "n": whole[:160],
                "aliases": [],
            }
            grouped[lid] = rec
        if whole:
            if not rec["n"]:
                rec["n"] = whole[:160]
            elif whole != rec["n"] and whole not in rec["aliases"] and len(rec["aliases"]) < 10:
                rec["aliases"].append(whole[:140])

    records = []
    for rec in grouped.values():
        if not rec["n"]:
            continue
        records.append({
            "id": rec["id"],
            "src": rec["src"],
            "t": rec["t"],
            "p": rec["p"],
            "n": rec["n"],
            "a": rec["aliases"],
        })

    print(f"[sync] EU FSF parsed: {len(records)} unique entities (as_of={as_of})")
    return records, as_of


def build_sanctions_index(all_records: list[dict], source_dates: dict[str, str]) -> dict:
    # Compact array representation for minimal JSON size & fast isolate parsing:
    # r[i] = [id, src, type_char, program, primary_name, aliases_array]
    compact_records = []
    exact_map: dict[str, list[int]] = defaultdict(list)
    token_inv: dict[str, list[int]] = defaultdict(list)

    for idx, rec in enumerate(all_records):
        compact_records.append([rec["id"], rec["src"], rec["t"], rec["p"], rec["n"], rec["a"]])
        names = [rec["n"]] + list(rec["a"])
        seen_toks = set()
        seen_exact = set()
        for nm in names:
            for strip in (False, True):
                norm = normalize_name(nm, strip_legal=strip)
                if len(norm) >= 2 and norm not in seen_exact:
                    seen_exact.add(norm)
                    exact_map[norm].append(idx)
            for tok in index_tokens(normalize_name(nm, strip_legal=True)):
                if tok not in seen_toks:
                    seen_toks.add(tok)
                    token_inv[tok].append(idx)

    # Cap ultra-frequent tokens (> 600 postings) so query CPU stays < 5ms on Cloudflare Workers Free
    pruned_inv = {tok: ids for tok, ids in token_inv.items() if len(ids) <= 600}
    print(
        f"[sync] Sanctions index: {len(compact_records)} records, "
        f"{len(exact_map)} exact keys, {len(pruned_inv)} inverted tokens "
        f"(pruned {len(token_inv) - len(pruned_inv)} noisy tokens)"
    )

    return {
        "v": 1,
        "generated_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "sources": source_dates,
        "count": len(compact_records),
        "r": compact_records,
        "e": dict(exact_map),
        "i": pruned_inv,
    }


def build_sec_tickers() -> tuple[dict, int]:
    print("[sync] Fetching SEC EDGAR company_tickers.json...")
    raw = json.loads(fetch_bytes(URLS["sec_tickers"], ua=SEC_UA).decode("utf-8"))
    by_ticker = {}
    by_norm = {}
    rows = []
    for item in raw.values():
        cik = str(item.get("cik_str", "")).zfill(10)
        ticker = str(item.get("ticker", "")).upper().strip()
        title = str(item.get("title", "")).strip()
        if not cik or not title:
            continue
        idx = len(rows)
        rows.append([cik, ticker, title])
        if ticker and ticker not in by_ticker:
            by_ticker[ticker] = idx
        for strip in (False, True):
            norm = normalize_name(title, strip_legal=strip)
            if norm and norm not in by_norm:
                by_norm[norm] = idx
    print(f"[sync] SEC EDGAR parsed: {len(rows)} public issuers")
    return {
        "v": 1,
        "generated_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "count": len(rows),
        "r": rows,
        "t": by_ticker,
        "n": by_norm,
    }, len(rows)


def shard_key(text: str) -> str:
    if not text:
        return "0"
    ch = text[0].lower()
    return ch if "a" <= ch <= "z" else "0"


def build_sanctions_shards(sanctions_idx: dict) -> dict[str, dict]:
    """Partition sanctions index into 27 self-contained edge-cacheable shards (a-z + 0)."""
    records = sanctions_idx["r"]
    exact_map = sanctions_idx["e"]
    token_inv = sanctions_idx["i"]

    buckets: dict[str, dict] = {}

    def get_bkt(k: str) -> dict:
        b = buckets.get(k)
        if b is None:
            b = {"g2l": {}, "r": [], "e": {}, "i": {}}
            buckets[k] = b
        return b

    def add_rec(b: dict, global_idx: int) -> int:
        local = b["g2l"].get(global_idx)
        if local is None:
            local = len(b["r"])
            b["g2l"][global_idx] = local
            b["r"].append(records[global_idx])
        return local

    for key, gids in exact_map.items():
        b = get_bkt(shard_key(key))
        b["e"][key] = [add_rec(b, gid) for gid in gids]

    for tok, gids in token_inv.items():
        b = get_bkt(shard_key(tok))
        b["i"][tok] = [add_rec(b, gid) for gid in gids]

    out = {}
    for k, b in buckets.items():
        out[k] = {
            "v": 1,
            "b": k,
            "generated_at": sanctions_idx["generated_at"],
            "sources": sanctions_idx["sources"],
            "count": sanctions_idx["count"],
            "r": b["r"],
            "e": b["e"],
            "i": b["i"],
        }
    return out


def upload_r2(local_path: Path, r2_key: str) -> None:
    env = os.environ.copy()
    env["NODE_OPTIONS"] = "--dns-result-order=ipv4first"
    env["CI"] = "1"
    cmd = [
        "wrangler", "r2", "object", "put",
        f"{BUCKET}/{r2_key}",
        "--file", str(local_path),
        "--content-type", "application/json",
        "--remote",
    ]
    subprocess.run(cmd, check=True, cwd=str(ROOT), env=env, stdout=subprocess.DEVNULL)
    print(f"[r2] Uploaded {BUCKET}/{r2_key} ({local_path.stat().st_size / 1024:.0f} KB)")


def main() -> None:
    do_upload = "--upload" in sys.argv
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    shards_dir = OUT_DIR / "shards"
    shards_dir.mkdir(parents=True, exist_ok=True)

    ofac_recs, ofac_date = parse_ofac()
    un_recs, un_date = parse_un()
    eu_recs, eu_date = parse_eu_fsf()
    all_recs = ofac_recs + un_recs + eu_recs

    source_dates = {
        "OFAC_SDN": {"as_of": ofac_date, "count": sum(1 for r in ofac_recs if r["src"] == "OFAC_SDN"), "url": "https://sanctionslist.ofac.treas.gov/"},
        "OFAC_CONS": {"as_of": ofac_date, "count": sum(1 for r in ofac_recs if r["src"] == "OFAC_CONS"), "url": "https://sanctionslist.ofac.treas.gov/"},
        "UN_SC": {"as_of": un_date, "count": len(un_recs), "url": "https://main.un.org/securitycouncil/en/content/un-sc-consolidated-list"},
        "EU_FSF": {"as_of": eu_date, "count": len(eu_recs), "url": "https://webgate.ec.europa.eu/fsd/fsf"},
    }

    sanctions_idx = build_sanctions_index(all_recs, source_dates)
    shards = build_sanctions_shards(sanctions_idx)
    sec_idx, sec_count = build_sec_tickers()

    sanctions_path = OUT_DIR / "sanctions-index.json"
    sec_path = OUT_DIR / "sec-tickers.json"
    meta_path = OUT_DIR / "meta.json"

    sanctions_path.write_text(json.dumps(sanctions_idx, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    sec_path.write_text(json.dumps(sec_idx, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")

    shard_files = []
    shard_sizes_kb = []
    for k, shard_obj in sorted(shards.items()):
        sp = shards_dir / f"s_{k}.json"
        sp.write_text(json.dumps(shard_obj, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
        shard_files.append((sp, f"shards/s_{k}.json"))
        shard_sizes_kb.append(round(sp.stat().st_size / 1024, 1))

    meta = {
        "generated_at": sanctions_idx["generated_at"],
        "sanctions_total": len(all_recs),
        "sanctions_sources": source_dates,
        "sec_issuers": sec_count,
        "sharded": True,
        "shard_count": len(shard_files),
        "avg_shard_kb": round(sum(shard_sizes_kb) / max(1, len(shard_sizes_kb)), 1),
        "max_shard_kb": max(shard_sizes_kb) if shard_sizes_kb else 0,
        "files": {
            "sanctions_mb": round(sanctions_path.stat().st_size / (1024 * 1024), 2),
            "sec_mb": round(sec_path.stat().st_size / (1024 * 1024), 2),
        },
    }
    meta_path.write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print("[sync] Summary:", json.dumps(meta, indent=2))

    if do_upload:
        upload_jobs = [(sanctions_path, "sanctions-index.json"), (sec_path, "sec-tickers.json"), (meta_path, "meta.json")] + shard_files
        with ThreadPoolExecutor(max_workers=6) as pool:
            futs = [pool.submit(upload_r2, lp, rk) for lp, rk in upload_jobs]
            for f in futs:
                f.result()
        print(f"[sync] Uploaded {len(upload_jobs)} dataset objects to R2 successfully.")


if __name__ == "__main__":
    main()
