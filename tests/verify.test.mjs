// Golden verification test suite for SoupUp KYB (validators + sanctions + MCP schema)
import assert from "node:assert/strict";
import fs from "node:fs";
import { validateLocalId, detectIdType } from "../src/validators.js";
import { MCP_TOOLS } from "../src/mcp.js";

console.log("=== 1. Deterministic Validators Golden Tests ===");

// India GSTIN (real Reliance + Infosys + TCS + corrupted last char + invalid state)
const gstValid = validateLocalId("27AAACR5055K1Z7");
assert.equal(gstValid.id_type, "IN_GSTIN");
assert.equal(gstValid.verdict, "PASS", gstValid.reason);
assert.equal(gstValid.metadata.state_name, "Maharashtra");
assert.equal(gstValid.metadata.entity_type, "Company");

assert.equal(validateLocalId("27AAACI4798L3ZW").verdict, "PASS");
assert.equal(validateLocalId("33AAACR4849R2ZR").verdict, "PASS");

const gstBadCheck = validateLocalId("27AAACR5055K1Z8");
assert.equal(gstBadCheck.verdict, "FAIL");
assert.equal(gstBadCheck.checksum_valid, false);

const gstBadState = validateLocalId("92AAACR5055K1Z7");
assert.equal(gstBadState.verdict, "FAIL");

// India PAN, CIN, IFSC
const panOk = validateLocalId("AABCU9603R");
assert.equal(panOk.verdict, "PASS");
assert.equal(panOk.metadata.entity_type, "Company");

const cinOk = validateLocalId("L17110MH1973PLC019786");
assert.equal(cinOk.verdict, "PASS");
assert.equal(cinOk.metadata.state_name, "Maharashtra");
assert.equal(cinOk.metadata.incorporation_year, 1973);
assert.equal(cinOk.metadata.listing_status, "Listed");

const ifscOk = validateLocalId("SBIN0000300");
assert.equal(ifscOk.verdict, "PASS");
assert.equal(ifscOk.metadata.bank_name, "State Bank of India");

// ISO 17442 LEI (Apple Inc. + corrupted digit)
const leiOk = validateLocalId("HWUPKR0MPOU8FGXBT394");
assert.equal(leiOk.id_type, "LEI");
assert.equal(leiOk.verdict, "PASS");
const leiBad = validateLocalId("HWUPKR0MPOU8FGXBT395");
assert.equal(leiBad.verdict, "FAIL");

// ISO 13616 IBAN (Germany + wrong length + corrupted checksum)
const ibanOk = validateLocalId("DE89 3704 0044 0532 0130 00");
assert.equal(ibanOk.id_type, "IBAN");
assert.equal(ibanOk.verdict, "PASS");
assert.equal(ibanOk.checksum_valid, true);
const ibanBad = validateLocalId("DE89370400440532013001");
assert.equal(ibanBad.verdict, "FAIL");

// US EIN (Apple valid prefix 94 vs invalid IRS prefix 07)
const einOk = validateLocalId("94-2404110");
assert.equal(einOk.id_type, "US_EIN");
assert.equal(einOk.verdict, "PASS");
const einBad = validateLocalId("07-1234567");
assert.equal(einBad.verdict, "FAIL");

// EU VAT syntax + GR->EL normalization
const grVat = validateLocalId("GR094014201");
assert.equal(grVat.id_type, "EU_VAT");
assert.equal(grVat.country, "EL");
assert.equal(grVat.verdict, "PASS");

// Australian ABN (ATO official test ABN 51 824 753 556)
const abnOk = validateLocalId("51 824 753 556", "AU_ABN");
assert.equal(abnOk.verdict, "PASS");
const abnBad = validateLocalId("51 824 753 557", "AU_ABN");
assert.equal(abnBad.verdict, "FAIL");

// Singapore UEN
const uenOk = validateLocalId("201234567A", "SG_UEN");
assert.equal(uenOk.verdict, "PASS");

// UK VAT
const ukOk = validateLocalId("GB999999973", "GB_VAT");
assert.equal(ukOk.verdict, "PASS");

console.log("✅ All deterministic validator golden tests passed!");

console.log("=== 2. MCP Tool Schema Footprint Check ===");
assert.equal(MCP_TOOLS.length, 5);
const schemaChars = JSON.stringify(MCP_TOOLS).length;
const estTokens = Math.ceil(schemaChars / 4);
console.log(`MCP tools count: ${MCP_TOOLS.length}, schema chars: ${schemaChars}, est tokens: ~${estTokens}`);
assert.ok(estTokens < 1800, `MCP tool schema too large: ~${estTokens} tokens`);

console.log("=== 3. Zero Em-Dash UI/SEO Check ===");
for (const fp of ["src/ui.js", "src/seo.js"]) {
  const txt = fs.readFileSync(fp, "utf8");
  assert.equal(txt.includes("\u2014"), false, `Found em-dash in ${fp}`);
  assert.equal(txt.includes("&mdash;"), false, `Found &mdash; in ${fp}`);
}
console.log("✅ Zero em-dashes verified!");
