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
  return { quantity, rate, taxable, withGst, intra, gstRate: GST_RATE, cgst, sgst, igst, gstAmount, total };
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

function amountInWords(amount) {
  const value = round2(amount);
  const rupees = Math.floor(value);
  const paise = Math.round((value - rupees) * 100);
  let words = "Rupees " + integerToWords(rupees);
  if (paise) words += " and " + twoDigits(paise) + " Paise";
  return words + " Only";
}

function formatINR(n) {
  return round2(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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
};
