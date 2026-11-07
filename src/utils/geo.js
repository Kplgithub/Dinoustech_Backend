// Indian states / UTs with their GST state codes, and the country list for projects.

const INDIA_STATES = [
  { name: "Andaman and Nicobar Islands", code: "35" },
  { name: "Andhra Pradesh", code: "37" },
  { name: "Arunachal Pradesh", code: "12" },
  { name: "Assam", code: "18" },
  { name: "Bihar", code: "10" },
  { name: "Chandigarh", code: "04" },
  { name: "Chhattisgarh", code: "22" },
  { name: "Dadra and Nagar Haveli and Daman and Diu", code: "26" },
  { name: "Delhi", code: "07" },
  { name: "Goa", code: "30" },
  { name: "Gujarat", code: "24" },
  { name: "Haryana", code: "06" },
  { name: "Himachal Pradesh", code: "02" },
  { name: "Jammu and Kashmir", code: "01" },
  { name: "Jharkhand", code: "20" },
  { name: "Karnataka", code: "29" },
  { name: "Kerala", code: "32" },
  { name: "Ladakh", code: "38" },
  { name: "Lakshadweep", code: "31" },
  { name: "Madhya Pradesh", code: "23" },
  { name: "Maharashtra", code: "27" },
  { name: "Manipur", code: "14" },
  { name: "Meghalaya", code: "17" },
  { name: "Mizoram", code: "15" },
  { name: "Nagaland", code: "13" },
  { name: "Odisha", code: "21" },
  { name: "Puducherry", code: "34" },
  { name: "Punjab", code: "03" },
  { name: "Rajasthan", code: "08" },
  { name: "Sikkim", code: "11" },
  { name: "Tamil Nadu", code: "33" },
  { name: "Telangana", code: "36" },
  { name: "Tripura", code: "16" },
  { name: "Uttar Pradesh", code: "09" },
  { name: "Uttarakhand", code: "05" },
  { name: "West Bengal", code: "19" },
];

// Country -> usual billing currency (anything not listed bills in USD)
const COUNTRIES = [
  ["India", "INR"], ["United States", "USD"], ["United Kingdom", "GBP"], ["United Arab Emirates", "AED"],
  ["Canada", "CAD"], ["Australia", "AUD"], ["Singapore", "SGD"], ["Germany", "EUR"], ["France", "EUR"],
  ["Netherlands", "EUR"], ["Ireland", "EUR"], ["Italy", "EUR"], ["Spain", "EUR"], ["Belgium", "EUR"],
  ["Austria", "EUR"], ["Finland", "EUR"], ["Portugal", "EUR"], ["Saudi Arabia", "USD"], ["Qatar", "USD"],
  ["Kuwait", "USD"], ["Oman", "USD"], ["Bahrain", "USD"], ["Israel", "USD"], ["South Africa", "USD"],
  ["Nigeria", "USD"], ["Kenya", "USD"], ["Egypt", "USD"], ["New Zealand", "USD"], ["Japan", "USD"],
  ["South Korea", "USD"], ["China", "USD"], ["Hong Kong", "USD"], ["Malaysia", "USD"], ["Indonesia", "USD"],
  ["Thailand", "USD"], ["Vietnam", "USD"], ["Philippines", "USD"], ["Nepal", "USD"], ["Bangladesh", "USD"],
  ["Sri Lanka", "USD"], ["Bhutan", "USD"], ["Maldives", "USD"], ["Switzerland", "USD"], ["Sweden", "USD"],
  ["Norway", "USD"], ["Denmark", "USD"], ["Poland", "USD"], ["Brazil", "USD"], ["Mexico", "USD"],
  ["Other", "USD"],
].map(([name, currency]) => ({ name, currency }));

function stateCode(stateName) {
  const n = String(stateName || "").trim().toLowerCase();
  const s = INDIA_STATES.find((x) => x.name.toLowerCase() === n);
  return s ? s.code : "";
}

function isIndia(country) {
  const c = String(country || "India").trim().toLowerCase();
  return c === "" || c === "india";
}

module.exports = { INDIA_STATES, COUNTRIES, stateCode, isIndia };
