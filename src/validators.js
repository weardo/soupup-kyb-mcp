// Deterministic multi-country Tax ID, Corporate ID, LEI & Bank ID validators
// Pure JS, < 1ms, zero network dependency. Always returns structured reasons + decoded metadata.

const INDIA_GST_STATES = {
  "01": "Jammu and Kashmir", "02": "Himachal Pradesh", "03": "Punjab",
  "04": "Chandigarh", "05": "Uttarakhand", "06": "Haryana", "07": "Delhi",
  "08": "Rajasthan", "09": "Uttar Pradesh", "10": "Bihar", "11": "Sikkim",
  "12": "Arunachal Pradesh", "13": "Nagaland", "14": "Manipur", "15": "Mizoram",
  "16": "Tripura", "17": "Meghalaya", "18": "Assam", "19": "West Bengal",
  "20": "Jharkhand", "21": "Odisha", "22": "Chhattisgarh", "23": "Madhya Pradesh",
  "24": "Gujarat", "25": "Daman and Diu (Legacy)", "26": "Dadra and Nagar Haveli and Daman and Diu",
  "27": "Maharashtra", "28": "Andhra Pradesh (Pre-2014)", "29": "Karnataka",
  "30": "Goa", "31": "Lakshadweep", "32": "Kerala", "33": "Tamil Nadu",
  "34": "Puducherry", "35": "Andaman and Nicobar Islands", "36": "Telangana",
  "37": "Andhra Pradesh", "38": "Ladakh", "97": "Other Territory", "99": "Centre Jurisdiction",
};

const INDIA_PAN_ENTITY_TYPES = {
  P: "Individual / Proprietor",
  C: "Company",
  H: "Hindu Undivided Family (HUF)",
  F: "Partnership Firm / LLP",
  A: "Association of Persons (AOP)",
  T: "Trust",
  B: "Body of Individuals (BOI)",
  L: "Local Authority",
  J: "Artificial Juridical Person",
  G: "Government",
};

const INDIA_CIN_STATES = {
  AN: "Andaman and Nicobar", AP: "Andhra Pradesh", AR: "Arunachal Pradesh", AS: "Assam",
  BR: "Bihar", CG: "Chhattisgarh", CH: "Chandigarh", DD: "Daman and Diu", DL: "Delhi",
  DN: "Dadra and Nagar Haveli", GA: "Goa", GJ: "Gujarat", HP: "Himachal Pradesh",
  HR: "Haryana", JH: "Jharkhand", JK: "Jammu and Kashmir", KA: "Karnataka", KL: "Kerala",
  LA: "Ladakh", LD: "Lakshadweep", MH: "Maharashtra", ML: "Meghalaya", MN: "Manipur",
  MP: "Madhya Pradesh", MZ: "Mizoram", NL: "Nagaland", OR: "Odisha", PB: "Punjab",
  PY: "Puducherry", RJ: "Rajasthan", SK: "Sikkim", TG: "Telangana", TN: "Tamil Nadu",
  TR: "Tripura", UP: "Uttar Pradesh", UR: "Uttarakhand", WB: "West Bengal",
};

const INDIA_CIN_CLASSES = {
  PTC: "Private Limited Company",
  PLC: "Public Limited Company",
  OPC: "One Person Company",
  GAP: "Government Private Company",
  GOI: "Government of India Company",
  SGC: "State Government Company",
  NPL: "Not-for-Profit / Section 8 Company",
  ULL: "Unlimited Liability Company",
  FTC: "Foreign Company Subsidiary",
  FLC: "Financial Lease Company",
};

const INDIA_BANKS_IFSC = {
  SBIN: "State Bank of India", HDFC: "HDFC Bank", ICIC: "ICICI Bank", UTIB: "Axis Bank",
  KKBK: "Kotak Mahindra Bank", INDB: "IndusInd Bank", YESB: "Yes Bank", PUNB: "Punjab National Bank",
  BARB: "Bank of Baroda", CNRB: "Canara Bank", UBIN: "Union Bank of India", BKID: "Bank of India",
  IDFB: "IDFC FIRST Bank", FDRL: "Federal Bank", IDIB: "Indian Bank", IOBA: "Indian Overseas Bank",
  CBIN: "Central Bank of India", UCBA: "UCO Bank", MAHB: "Bank of Maharashtra", PSIB: "Punjab & Sind Bank",
  RATN: "RBL Bank", SIBL: "South Indian Bank", KARB: "Karnataka Bank", KVBL: "Karur Vysya Bank",
  CIUB: "City Union Bank", DCBL: "DCB Bank", SCBL: "Standard Chartered Bank", HSBC: "HSBC India",
  CITI: "Citibank India", DEUT: "Deutsche Bank India", DBSS: "DBS Bank India", AUBL: "AU Small Finance Bank",
  ESFB: "Equitas Small Finance Bank", UJVN: "Ujjivan Small Finance Bank", PYTM: "Paytm Payments Bank",
  AIRP: "Airtel Payments Bank", JIOB: "Jio Payments Bank", IPOS: "India Post Payments Bank",
};

// Official ISO 13616 IBAN lengths across 86 countries
const IBAN_LENGTHS = {
  AD: 24, AE: 23, AL: 28, AT: 20, AZ: 28, BA: 20, BE: 16, BG: 22, BH: 22, BI: 27,
  BR: 29, BY: 28, CH: 21, CR: 22, CY: 28, CZ: 24, DE: 22, DJ: 27, DK: 18, DO: 28,
  EE: 20, EG: 29, ES: 24, FI: 18, FK: 18, FO: 18, FR: 27, GB: 22, GE: 22, GI: 23,
  GL: 18, GR: 27, GT: 28, HR: 21, HU: 28, IE: 22, IL: 23, IQ: 23, IS: 26, IT: 27,
  JO: 30, KW: 30, KZ: 20, LB: 28, LC: 32, LI: 21, LT: 20, LU: 20, LV: 21, LY: 25,
  MC: 27, MD: 24, ME: 22, MK: 19, MN: 20, MR: 27, MT: 31, MU: 30, NI: 28, NL: 18,
  NO: 15, OM: 23, PK: 24, PL: 28, PS: 29, PT: 25, QA: 29, RO: 24, RS: 22, RU: 33,
  SA: 24, SC: 31, SD: 18, SE: 24, SI: 19, SK: 24, SM: 27, SO: 23, ST: 25, SV: 28,
  TL: 23, TN: 24, TR: 26, UA: 29, VA: 22, VG: 24, XK: 20, YE: 30,
};

// Official IRS valid 2-digit EIN campus prefixes
const VALID_US_EIN_PREFIXES = new Set([
  "01","02","03","04","05","06","10","11","12","13","14","15","16",
  "20","21","22","23","24","25","26","27","30","31","32","33","34","35","36","37","38","39",
  "40","41","42","43","44","45","46","47","48","50","51","52","53","54","55","56","57","58","59",
  "60","61","62","63","64","65","66","67","68","71","72","73","74","75","76","77",
  "80","81","82","83","84","85","86","87","88","90","91","92","93","94","95","98","99",
]);

// Official EU VIES member states + XI (Northern Ireland) syntax rules
export const EU_VAT_PATTERNS = {
  AT: /^U\d{8}$/,
  BE: /^[01]\d{9}$/,
  BG: /^\d{9,10}$/,
  CY: /^\d{8}[A-Z]$/,
  CZ: /^\d{8,10}$/,
  DE: /^\d{9}$/,
  DK: /^\d{8}$/,
  EE: /^\d{9}$/,
  EL: /^\d{9}$/, // Greece (VIES uses EL, not GR)
  ES: /^[A-Z0-9]\d{7}[A-Z0-9]$/,
  FI: /^\d{8}$/,
  FR: /^[A-HJ-NP-Z0-9]{2}\d{9}$/,
  HR: /^\d{11}$/,
  HU: /^\d{8}$/,
  IE: /^(\d{7}[A-Z]{1,2}|\d[A-Z+*]\d{5}[A-Z])$/,
  IT: /^\d{11}$/,
  LT: /^(\d{9}|\d{12})$/,
  LU: /^\d{8}$/,
  LV: /^\d{11}$/,
  MT: /^\d{8}$/,
  NL: /^\d{9}B\d{2}$/,
  PL: /^\d{10}$/,
  PT: /^\d{9}$/,
  RO: /^\d{2,10}$/,
  SE: /^\d{12}$/,
  SI: /^\d{8}$/,
  SK: /^\d{10}$/,
  XI: /^(\d{9}|\d{12}|GD\d{3}|HA\d{3})$/,
};

// Exact ISO 7064 Mod-97-10 calculation for alphanumeric strings (LEI, IBAN)
export function mod97Alnum(str) {
  let rem = 0;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code >= 48 && code <= 57) {
      rem = (rem * 10 + (code - 48)) % 97;
    } else if (code >= 65 && code <= 90) {
      const val = code - 55; // A=10 .. Z=35
      rem = (rem * 100 + val) % 97;
    } else {
      return -1;
    }
  }
  return rem;
}

export function cleanId(raw) {
  return String(raw || "").trim().toUpperCase().replace(/[\s\-./]+/g, "");
}

export function validateLei(raw) {
  const id = cleanId(raw);
  if (!/^[A-Z0-9]{20}$/.test(id)) {
    return {
      id_type: "LEI",
      normalized: id,
      syntax_valid: false,
      checksum_valid: false,
      verdict: "FAIL",
      reason: "ISO 17442 LEI must be exactly 20 alphanumeric characters.",
    };
  }
  const ok = mod97Alnum(id) === 1;
  return {
    id_type: "LEI",
    normalized: id,
    syntax_valid: true,
    checksum_valid: ok,
    verdict: ok ? "PASS" : "FAIL",
    metadata: { lou_prefix: id.slice(0, 4), entity_id: id.slice(4, 18), check_digits: id.slice(18, 20) },
    reason: ok ? "Valid ISO 17442 LEI format and Mod-97-10 check digits." : "Invalid ISO 7064 Mod-97-10 check digits.",
  };
}

export function validateGstin(raw) {
  const id = cleanId(raw);
  const re = /^(\d{2})([A-Z]{5}\d{4}[A-Z])([1-9A-Z])Z([0-9A-Z])$/;
  const m = id.match(re);
  if (!m) {
    return {
      id_type: "IN_GSTIN",
      country: "IN",
      normalized: id,
      syntax_valid: false,
      checksum_valid: false,
      verdict: "FAIL",
      reason: "Invalid India GSTIN structure. Expected 15 chars: 2-digit state + 10-char PAN + entity no + 'Z' + check char.",
    };
  }
  const [, stateCode, pan, entityCount, givenCheck] = m;
  const stateName = INDIA_GST_STATES[stateCode];
  if (!stateName) {
    return {
      id_type: "IN_GSTIN",
      country: "IN",
      normalized: id,
      syntax_valid: false,
      checksum_valid: false,
      verdict: "FAIL",
      reason: `Unrecognized Indian GST state/UT code '${stateCode}'.`,
    };
  }
  const panTypeCode = pan[3];
  const entityType = INDIA_PAN_ENTITY_TYPES[panTypeCode] || null;
  if (!entityType) {
    return {
      id_type: "IN_GSTIN",
      country: "IN",
      normalized: id,
      syntax_valid: false,
      checksum_valid: false,
      verdict: "FAIL",
      reason: `Invalid embedded PAN 4th-character entity type '${panTypeCode}'.`,
    };
  }

  // Official GSTIN Mod-36 Luhn-like check digit over first 14 chars
  const chars = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const val = chars.indexOf(id[i]);
    const factor = i % 2 === 0 ? 1 : 2;
    const prod = val * factor;
    sum += Math.floor(prod / 36) + (prod % 36);
  }
  const expectedCheck = chars[(36 - (sum % 36)) % 36];
  const ok = givenCheck === expectedCheck;

  return {
    id_type: "IN_GSTIN",
    country: "IN",
    normalized: id,
    syntax_valid: true,
    checksum_valid: ok,
    verdict: ok ? "PASS" : "FAIL",
    metadata: {
      state_code: stateCode,
      state_name: stateName,
      embedded_pan: pan,
      entity_type_code: panTypeCode,
      entity_type: entityType,
      registration_number_in_state: entityCount,
    },
    reason: ok
      ? `Valid India GSTIN structure & Mod-36 check digit (${stateName}, ${entityType}). Note: deterministic checksum check; live GST portal status requires authorized GSP.`
      : `Invalid GSTIN check character (got '${givenCheck}', expected '${expectedCheck}').`,
  };
}

export function validatePan(raw) {
  const id = cleanId(raw);
  if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(id)) {
    return {
      id_type: "IN_PAN",
      country: "IN",
      normalized: id,
      syntax_valid: false,
      checksum_valid: null,
      verdict: "FAIL",
      reason: "Invalid India PAN format. Expected 5 letters + 4 digits + 1 letter.",
    };
  }
  const entityType = INDIA_PAN_ENTITY_TYPES[id[3]];
  if (!entityType) {
    return {
      id_type: "IN_PAN",
      country: "IN",
      normalized: id,
      syntax_valid: false,
      checksum_valid: null,
      verdict: "FAIL",
      reason: `Invalid PAN 4th character '${id[3]}' (not a valid Income Tax entity category).`,
    };
  }
  return {
    id_type: "IN_PAN",
    country: "IN",
    normalized: id,
    syntax_valid: true,
    checksum_valid: null,
    verdict: "PASS",
    metadata: { entity_type_code: id[3], entity_type: entityType, holder_initial: id[4] },
    reason: `Valid India PAN structure (${entityType}).`,
  };
}

export function validateCin(raw) {
  const id = cleanId(raw);
  const m = id.match(/^([LU])(\d{5})([A-Z]{2})(\d{4})([A-Z]{3})(\d{6})$/);
  if (!m) {
    return {
      id_type: "IN_CIN",
      country: "IN",
      normalized: id,
      syntax_valid: false,
      checksum_valid: null,
      verdict: "FAIL",
      reason: "Invalid India MCA CIN format. Expected 21 chars: [L|U] + 5-digit NIC + 2-letter state + 4-digit year + 3-letter class + 6-digit ROC reg.",
    };
  }
  const [, listing, nic, stateCode, yearStr, cls, rocNum] = m;
  const year = Number(yearStr);
  const stateName = INDIA_CIN_STATES[stateCode];
  const className = INDIA_CIN_CLASSES[cls];
  const validYear = year >= 1850 && year <= new Date().getUTCFullYear() + 1;
  if (!stateName || !validYear) {
    return {
      id_type: "IN_CIN",
      country: "IN",
      normalized: id,
      syntax_valid: false,
      checksum_valid: null,
      verdict: "FAIL",
      reason: !stateName ? `Unrecognized MCA state code '${stateCode}'.` : `Invalid incorporation year '${year}'.`,
    };
  }
  return {
    id_type: "IN_CIN",
    country: "IN",
    normalized: id,
    syntax_valid: true,
    checksum_valid: null,
    verdict: "PASS",
    metadata: {
      listing_status: listing === "L" ? "Listed" : "Unlisted",
      nic_industry_code: nic,
      state_code: stateCode,
      state_name: stateName,
      incorporation_year: year,
      company_class_code: cls,
      company_class: className || cls,
      roc_registration_number: rocNum,
    },
    reason: `Valid India MCA CIN (${listing === "L" ? "Listed" : "Unlisted"} ${className || cls}, ${stateName}, ${year}).`,
  };
}

export function validateIfsc(raw) {
  const id = cleanId(raw);
  const m = id.match(/^([A-Z]{4})0([A-Z0-9]{6})$/);
  if (!m) {
    return {
      id_type: "IN_IFSC",
      country: "IN",
      normalized: id,
      syntax_valid: false,
      checksum_valid: null,
      verdict: "FAIL",
      reason: "Invalid India IFSC format. Expected 4 bank letters + '0' + 6 alphanumeric branch chars.",
    };
  }
  const [, bankCode, branchCode] = m;
  return {
    id_type: "IN_IFSC",
    country: "IN",
    normalized: id,
    syntax_valid: true,
    checksum_valid: null,
    verdict: "PASS",
    metadata: {
      bank_code: bankCode,
      bank_name: INDIA_BANKS_IFSC[bankCode] || null,
      branch_code: branchCode,
    },
    reason: `Valid RBI IFSC format (${INDIA_BANKS_IFSC[bankCode] || bankCode}, branch ${branchCode}).`,
  };
}

export function validateIban(raw) {
  const id = cleanId(raw);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(id)) {
    return {
      id_type: "IBAN",
      normalized: id,
      syntax_valid: false,
      checksum_valid: false,
      verdict: "FAIL",
      reason: "Invalid IBAN structure. Expected 2-letter country + 2 check digits + BBAN.",
    };
  }
  const country = id.slice(0, 2);
  const expectedLen = IBAN_LENGTHS[country];
  if (!expectedLen) {
    return {
      id_type: "IBAN",
      country,
      normalized: id,
      syntax_valid: false,
      checksum_valid: false,
      verdict: "FAIL",
      reason: `Country code '${country}' is not a recognized ISO 13616 IBAN country.`,
    };
  }
  if (id.length !== expectedLen) {
    return {
      id_type: "IBAN",
      country,
      normalized: id,
      syntax_valid: false,
      checksum_valid: false,
      verdict: "FAIL",
      reason: `IBAN for '${country}' must be exactly ${expectedLen} characters (got ${id.length}).`,
    };
  }
  const rearranged = id.slice(4) + id.slice(0, 4);
  const ok = mod97Alnum(rearranged) === 1;
  return {
    id_type: "IBAN",
    country,
    normalized: id,
    formatted: id.replace(/(.{4})/g, "$1 ").trim(),
    syntax_valid: true,
    checksum_valid: ok,
    verdict: ok ? "PASS" : "FAIL",
    metadata: { country, check_digits: id.slice(2, 4), bban: id.slice(4), length: id.length },
    reason: ok ? `Valid ISO 13616 IBAN and Mod-97-10 checksum (${country}).` : "Invalid ISO 7064 Mod-97-10 IBAN check digits.",
  };
}

export function validateUsEin(raw) {
  const digits = String(raw || "").replace(/[^0-9]/g, "");
  if (digits.length !== 9) {
    return {
      id_type: "US_EIN",
      country: "US",
      normalized: digits,
      syntax_valid: false,
      checksum_valid: null,
      verdict: "FAIL",
      reason: "US EIN must contain exactly 9 digits (XX-XXXXXXX).",
    };
  }
  const prefix = digits.slice(0, 2);
  const ok = VALID_US_EIN_PREFIXES.has(prefix);
  const formatted = `${prefix}-${digits.slice(2)}`;
  return {
    id_type: "US_EIN",
    country: "US",
    normalized: digits,
    formatted,
    syntax_valid: ok,
    checksum_valid: null,
    verdict: ok ? "PASS" : "FAIL",
    metadata: { irs_campus_prefix: prefix },
    reason: ok
      ? `Valid US EIN format and assigned IRS prefix (${prefix}). Note: IRS does not publish a live EIN lookup API; public US issuers can be cross-checked via SEC EDGAR.`
      : `Invalid IRS campus prefix '${prefix}' (never issued by the IRS).`,
  };
}

export function validateUkVat(raw) {
  let id = cleanId(raw);
  if (id.startsWith("GB")) id = id.slice(2);
  if (/^GD\d{3}$/.test(id)) {
    const n = Number(id.slice(2));
    const ok = n <= 499;
    return { id_type: "GB_VAT", country: "GB", normalized: `GB${id}`, syntax_valid: ok, checksum_valid: null, verdict: ok ? "PASS" : "FAIL", metadata: { category: "UK Government Department" }, reason: ok ? "Valid UK Government Department VAT format." : "Invalid UK GD VAT range (must be GD000-GD499)." };
  }
  if (/^HA\d{3}$/.test(id)) {
    const n = Number(id.slice(2));
    const ok = n >= 500 && n <= 999;
    return { id_type: "GB_VAT", country: "GB", normalized: `GB${id}`, syntax_valid: ok, checksum_valid: null, verdict: ok ? "PASS" : "FAIL", metadata: { category: "UK Health Authority" }, reason: ok ? "Valid UK Health Authority VAT format." : "Invalid UK HA VAT range (must be HA500-HA999)." };
  }
  if (!/^\d{9}(\d{3})?$/.test(id)) {
    return { id_type: "GB_VAT", country: "GB", normalized: `GB${id}`, syntax_valid: false, checksum_valid: false, verdict: "FAIL", reason: "UK VAT must be GB + 9 or 12 digits (or GD/HA + 3 digits)." };
  }
  const d = id.slice(0, 9).split("").map(Number);
  const check = d[7] * 10 + d[8];
  const weighted = d[0]*8 + d[1]*7 + d[2]*6 + d[3]*5 + d[4]*4 + d[5]*3 + d[6]*2;
  const standardValid = (weighted + check) % 97 === 0 && !(Number(id.slice(0, 7)) >= 100000 && Number(id.slice(0, 7)) <= 999999 && check === 0);
  const altValid = (weighted + check + 55) % 97 === 0;
  const ok = standardValid || altValid;
  return {
    id_type: "GB_VAT",
    country: "GB",
    normalized: `GB${id}`,
    syntax_valid: true,
    checksum_valid: ok,
    verdict: ok ? "PASS" : "FAIL",
    metadata: { branch_digits: id.length === 12 ? id.slice(9) : null, algorithm: standardValid ? "Mod-97 Standard" : altValid ? "Mod-97 +55" : "Failed" },
    reason: ok ? "Valid UK VAT structure and Mod-97 checksum." : "Invalid UK VAT Mod-97 check digits.",
  };
}

export function validateAuAbn(raw) {
  const digits = String(raw || "").replace(/[^0-9]/g, "");
  if (digits.length !== 11) {
    return { id_type: "AU_ABN", country: "AU", normalized: digits, syntax_valid: false, checksum_valid: false, verdict: "FAIL", reason: "Australian ABN must be exactly 11 digits." };
  }
  const weights = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19];
  const nums = digits.split("").map(Number);
  nums[0] -= 1;
  const sum = nums.reduce((acc, n, i) => acc + n * weights[i], 0);
  const ok = sum % 89 === 0;
  return {
    id_type: "AU_ABN",
    country: "AU",
    normalized: digits,
    formatted: `${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5, 8)} ${digits.slice(8)}`,
    syntax_valid: true,
    checksum_valid: ok,
    verdict: ok ? "PASS" : "FAIL",
    reason: ok ? "Valid Australian ABN format and Mod-89 weighted checksum." : "Invalid Australian ABN Mod-89 checksum.",
  };
}

export function validateSgUen(raw) {
  const id = cleanId(raw);
  let category = null;
  if (/^\d{8}[A-Z]$/.test(id)) category = "Business (ROB)";
  else if (/^(19|20)\d{7}[A-Z]$/.test(id)) category = "Local Company (ROC)";
  else if (/^[TSR]\d{2}(LP|LL|FC|PF|RF|MQ|MM|NB|CC|CS|MB|FM|GS|DP|CP|NR|CM|CD|MD|HS|VH|CH|MH|CL|XL|CX|HC|RP|TU|TC|FB|FN|PA|PB|SS|MC|SM|GA|GB)\d{4}[A-Z]$/.test(id)) category = "Other Registered Entity";
  const ok = Boolean(category);
  return {
    id_type: "SG_UEN",
    country: "SG",
    normalized: id,
    syntax_valid: ok,
    checksum_valid: null,
    verdict: ok ? "PASS" : "FAIL",
    metadata: category ? { entity_category: category } : {},
    reason: ok ? `Valid Singapore ACRA UEN structure (${category}).` : "Invalid Singapore UEN format.",
  };
}

export function parseEuVat(raw, countryHint = "") {
  let id = cleanId(raw);
  let cc = String(countryHint || "").trim().toUpperCase();
  if (cc === "GR") cc = "EL";
  let num = id;

  const prefix2 = id.slice(0, 2);
  if (prefix2 === "GR") {
    cc = "EL";
    num = id.slice(2);
  } else if (EU_VAT_PATTERNS[prefix2]) {
    cc = prefix2;
    num = id.slice(2);
  } else if (cc && EU_VAT_PATTERNS[cc]) {
    num = id;
  } else {
    return {
      id_type: "EU_VAT",
      country: cc || null,
      normalized: id,
      syntax_valid: false,
      checksum_valid: null,
      verdict: "FAIL",
      reason: "Unrecognized EU VAT country prefix. Prefix with a 2-letter EU country code (e.g. IE6388047V, DE123456789, EL123456789).",
    };
  }

  const pattern = EU_VAT_PATTERNS[cc];
  const ok = Boolean(pattern && pattern.test(num));
  return {
    id_type: "EU_VAT",
    country: cc,
    vat_number: num,
    normalized: `${cc}${num}`,
    syntax_valid: ok,
    checksum_valid: null,
    verdict: ok ? "PASS" : "FAIL",
    reason: ok ? `Valid ${cc} EU VAT syntax.` : `Invalid ${cc} EU VAT format for number '${num}'.`,
  };
}

export function detectIdType(raw, countryHint = "") {
  const id = cleanId(raw);
  const hint = String(countryHint || "").trim().toUpperCase();

  if (/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(id)) return "IN_GSTIN";
  if (/^[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$/.test(id)) return "IN_CIN";
  if (/^[A-Z]{5}\d{4}[A-Z]$/.test(id)) return "IN_PAN";
  if (/^[A-Z]{4}0[A-Z0-9]{6}$/.test(id) && (!hint || hint === "IN")) return "IN_IFSC";
  if (/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(id) && IBAN_LENGTHS[id.slice(0, 2)] === id.length) return "IBAN";
  if (/^[A-Z0-9]{20}$/.test(id) && mod97Alnum(id) === 1) return "LEI";
  if (id.startsWith("GB") || hint === "GB" || hint === "UK") return "GB_VAT";
  const p2 = id.slice(0, 2) === "GR" ? "EL" : id.slice(0, 2);
  if (EU_VAT_PATTERNS[p2] && id.length >= 6 && id.length <= 15) return "EU_VAT";
  if (hint && (EU_VAT_PATTERNS[hint] || hint === "GR")) return "EU_VAT";
  if (/^\d{2}-\d{7}$/.test(String(raw || "").trim()) || (hint === "US" && /^\d{9}$/.test(id))) return "US_EIN";
  if (hint === "AU" && /^\d{11}$/.test(id)) return "AU_ABN";
  if (hint === "SG") return "SG_UEN";
  if (/^[A-Z0-9]{20}$/.test(id)) return "LEI";
  return "UNKNOWN";
}

export function validateLocalId(raw, explicitType = "", countryHint = "") {
  const t = String(explicitType || "").trim().toUpperCase().replace(/[\s-]+/g, "_");
  const resolved = t && t !== "AUTO" ? t : detectIdType(raw, countryHint);

  switch (resolved) {
    case "LEI": return validateLei(raw);
    case "GSTIN":
    case "IN_GSTIN": return validateGstin(raw);
    case "PAN":
    case "IN_PAN": return validatePan(raw);
    case "CIN":
    case "IN_CIN": return validateCin(raw);
    case "IFSC":
    case "IN_IFSC": return validateIfsc(raw);
    case "IBAN": return validateIban(raw);
    case "EIN":
    case "US_EIN": return validateUsEin(raw);
    case "UK_VAT":
    case "GB_VAT": return validateUkVat(raw);
    case "ABN":
    case "AU_ABN": return validateAuAbn(raw);
    case "UEN":
    case "SG_UEN": return validateSgUen(raw);
    case "VAT":
    case "EU_VAT": return parseEuVat(raw, countryHint);
    default:
      return {
        id_type: "UNKNOWN",
        normalized: cleanId(raw),
        syntax_valid: false,
        checksum_valid: null,
        verdict: "FAIL",
        reason: "Could not auto-detect ID type. Pass explicit id_type (EU_VAT, IN_GSTIN, IN_PAN, IN_CIN, IN_IFSC, IBAN, LEI, US_EIN, GB_VAT, AU_ABN, SG_UEN).",
      };
  }
}
