// Invoice numbers, GST split and amount in words, shared by the invoice form,
// the on-screen preview and the PDF so all three always show the same figures.

const SELLER = {
  name: "Dinoustech Private Limited",
  gstin: "08AAKCD5415F1ZQ",
  pan: "AAKCD5415F",
  state: "Rajasthan",
  stateCode: "08",
  addressLines: [
    "Plot no. 2, 4th floor, Ganga Tower, Tagore Nagar,",
    "Chitrakoot Marg, Ajmer Road, Jaipur,",
    "Rajasthan, India - 302021",
  ],
  phone: "+91 91663 73236",
  website: "www.dinoustech.com",
  bank: {
    accountName: "Dinoustech Private Limited",
    accountNo: "50200091101451",
    ifsc: "HDFC0008033",
    bankName: "HDFC Bank",
  },
  signatory: "Kapil Sharma",
};

// SAC for "IT design and development services"
const DEFAULT_SAC = "998314";
const GST_RATE = 18;
const INVOICE_PREFIX = "DT";

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

// Indian financial year label for a date, e.g. 7 Nov 2026 -> "26-27"
function financialYear(date) {
  const d = date ? new Date(date) : new Date();
  const y = d.getFullYear();
  const start = d.getMonth() >= 3 ? y : y - 1;
  return `${String(start).slice(-2)}-${String(start + 1).slice(-2)}`;
}

function formatInvoiceNo(serial, date) {
  return `${INVOICE_PREFIX}/${financialYear(date)}/${serial}`;
}

// Next serial number: highest saved serial + 1 (works when there are no invoices yet)
async function nextInvoiceNumber(invoiceModel, date) {
  const last = await invoiceModel.findOne({ serial_no: { $ne: null } }, { serial_no: 1 }).sort({ serial_no: -1 }).lean();
  const serial = (last && Number(last.serial_no) ? Number(last.serial_no) : 0) + 1;
  return { serial, invoiceNo: formatInvoiceNo(serial, date) };
}

// Same state as the seller (Rajasthan, code 08) -> CGST + SGST, otherwise IGST
function isIntraState(inv) {
  const code = String(inv.state_code || "").replace(/\D/g, "");
  if (code) return Number(code) === Number(SELLER.stateCode);
  const gstin = String(inv.gst_number || "").trim();
  if (/^\d{2}/.test(gstin)) return gstin.slice(0, 2) === SELLER.stateCode;
  return String(inv.state || "").trim().toLowerCase() === SELLER.state.toLowerCase();
}

function calcInvoice(inv) {
  const currency = currencyOf(inv.currency);
  const quantity = Math.max(1, Number(inv.quantity) || 1);
  const taxable = round2(inv.invoice_amount);
  const rate = round2(taxable / quantity);
  const withGst = inv.with_gst !== false && String(inv.with_gst) !== "false";
  const intra = isIntraState(inv);
  let cgst = 0, sgst = 0, igst = 0;
  if (withGst) {
    if (intra) {
      cgst = round2((taxable * GST_RATE) / 200);
      sgst = cgst;
    } else {
      igst = round2((taxable * GST_RATE) / 100);
    }
  }
  const gstAmount = round2(cgst + sgst + igst);
  const total = round2(taxable + gstAmount);
  return { currency, quantity, rate, taxable, withGst, intra, gstRate: GST_RATE, cgst, sgst, igst, gstAmount, total };
}

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
  "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function twoDigits(n) {
  if (n < 20) return ONES[n];
  return (TENS[Math.floor(n / 10)] + (n % 10 ? " " + ONES[n % 10] : "")).trim();
}

function threeDigits(n) {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  return [h ? ONES[h] + " Hundred" : "", rest ? twoDigits(rest) : ""].filter(Boolean).join(" ");
}

// Indian numbering: crore, lakh, thousand
function integerToWords(num) {
  num = Math.floor(Math.abs(num));
  if (num === 0) return "Zero";
  const parts = [];
  const crore = Math.floor(num / 10000000); num %= 10000000;
  const lakh = Math.floor(num / 100000); num %= 100000;
  const thousand = Math.floor(num / 1000); num %= 1000;
  if (crore) parts.push(integerToWords(crore) + " Crore");
  if (lakh) parts.push(twoDigits(lakh) + " Lakh");
  if (thousand) parts.push(twoDigits(thousand) + " Thousand");
  if (num) parts.push(threeDigits(num));
  return parts.join(" ");
}

// Currencies for clients outside India. Amounts are always stored in the project's currency.
const CURRENCIES = {
  INR: { symbol: "₹", pdfSymbol: "Rs.", name: "Rupees", sub: "Paise" },
  USD: { symbol: "$", pdfSymbol: "USD", name: "US Dollars", sub: "Cents" },
  EUR: { symbol: "€", pdfSymbol: "EUR", name: "Euros", sub: "Cents" },
  GBP: { symbol: "£", pdfSymbol: "GBP", name: "Pounds", sub: "Pence" },
  AED: { symbol: "AED", pdfSymbol: "AED", name: "UAE Dirhams", sub: "Fils" },
  AUD: { symbol: "A$", pdfSymbol: "AUD", name: "Australian Dollars", sub: "Cents" },
  CAD: { symbol: "C$", pdfSymbol: "CAD", name: "Canadian Dollars", sub: "Cents" },
  SGD: { symbol: "S$", pdfSymbol: "SGD", name: "Singapore Dollars", sub: "Cents" },
};

function currencyOf(code) {
  const c = String(code || "INR").toUpperCase();
  return CURRENCIES[c] ? c : "INR";
}

function amountInWords(amount, currency) {
  const cur = CURRENCIES[currencyOf(currency)];
  const value = round2(amount);
  const whole = Math.floor(value);
  const fraction = Math.round((value - whole) * 100);
  let words = cur.name + " " + integerToWords(whole);
  if (fraction) words += " and " + twoDigits(fraction) + " " + cur.sub;
  return words + " Only";
}

function formatINR(n) {
  return round2(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// "₹ 1,18,000.00" / "$ 5,000.00"
function money(n, currency) {
  return CURRENCIES[currencyOf(currency)].symbol + " " + formatINR(n);
}

function isTrue(v) {
  return v === true || String(v).toLowerCase() === "true" || v === "on" || v === "1";
}

// Project money in one place: base amount, GST on top (if with GST), what the client
// has paid and what is still pending. Works for old records too (computed, not trusted).
function projectTotals(p) {
  const base = round2(Math.max(0, Number(p.project_amount) || 0));
  const withGst = isTrue(p.with_gst);
  const gst = withGst ? round2((base * GST_RATE) / 100) : 0;
  const total = round2(base + gst);
  const received = round2(Number(p.deposited_amount) || 0);
  const remaining = round2(total - received);
  let status = "Unpaid";
  if (total > 0 && remaining <= 0) status = "Paid";
  else if (received > 0) status = "Partly paid";
  return { currency: currencyOf(p.currency), base, withGst, gst, total, received, remaining, status };
}

// Invoice amount typed as "total incl. GST" -> taxable value (11800 -> 10000 at 18%)
function taxableFromInclusive(total, withGst) {
  const t = Math.max(0, Number(total) || 0);
  return withGst ? round2((t * 100) / (100 + GST_RATE)) : round2(t);
}

// Sum a list of {currency, value} into "₹ 1,00,000.00 + $ 500.00"
function sumByCurrency(rows) {
  const by = {};
  rows.forEach((r) => {
    const c = currencyOf(r.currency);
    by[c] = round2((by[c] || 0) + (Number(r.value) || 0));
  });
  return by;
}
function formatSums(by) {
  // skip other currencies that are zero, so "₹ 1,000.00 + $ 0.00" reads "₹ 1,000.00"
  const keys = Object.keys(by).filter((k) => k === "INR" || Math.abs(by[k]) >= 0.005);
  if (!keys.length) return money(0, "INR");
  if (keys.length > 1 && Math.abs(by.INR || 0) < 0.005) keys.splice(keys.indexOf("INR"), 1);
  keys.sort((a, b) => (a === "INR" ? -1 : b === "INR" ? 1 : a.localeCompare(b)));
  return keys.map((k) => money(by[k], k)).join(" + ");
}

// SAC suggestion from the service description (default: IT design & development)
const SAC_CODES = [
  { code: "998314", label: "IT design & development (apps, websites, software)" },
  { code: "998313", label: "IT consulting & support / maintenance" },
  { code: "998315", label: "Hosting & IT infrastructure provisioning" },
  { code: "998316", label: "IT infrastructure & network management" },
  { code: "998319", label: "Other IT services" },
  { code: "998361", label: "Advertising / digital marketing services" },
];
function suggestSac(description) {
  const d = String(description || "").toLowerCase();
  if (/hosting|server|domain|cloud/.test(d)) return "998315";
  if (/marketing|seo|advertis|social media|ads\b/.test(d)) return "998361";
  if (/consult|support|maintenance|amc/.test(d)) return "998313";
  return DEFAULT_SAC;
}

module.exports = {
  SELLER,
  DEFAULT_SAC,
  GST_RATE,
  financialYear,
  formatInvoiceNo,
  nextInvoiceNumber,
  isIntraState,
  calcInvoice,
  amountInWords,
  formatINR,
  money,
  isTrue,
  round2,
  CURRENCIES,
  currencyOf,
  projectTotals,
  taxableFromInclusive,
  sumByCurrency,
  formatSums,
  SAC_CODES,
  suggestSac,
};
