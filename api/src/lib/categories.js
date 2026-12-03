// ============================================================
// NEXORA - spending categories and how outside data maps onto them
// (Plaid's categories and receipt types from Document Intelligence)
// ============================================================

const CATEGORIES = [
  "Housing", "Groceries", "Dining", "Transportation", "Utilities", "Entertainment",
  "Shopping", "Subscriptions", "Health", "Travel", "Savings", "Other",
];

// Plaid "personal_finance_category" -> our category.
// Returns null for money coming in or moving between accounts: not spending.
function categoryFromPlaid(pfc, legacyCategory) {
  const primary = pfc && pfc.primary;
  const detailed = (pfc && pfc.detailed) || "";
  switch (primary) {
    case "INCOME":
    case "TRANSFER_IN":
    case "TRANSFER_OUT":
      return null;
    case "FOOD_AND_DRINK":
      return detailed.includes("GROCERIES") ? "Groceries" : "Dining";
    case "TRANSPORTATION":
      return "Transportation";
    case "TRAVEL":
      return "Travel";
    case "RENT_AND_UTILITIES":
      return detailed.includes("RENT") ? "Housing" : "Utilities";
    case "ENTERTAINMENT":
      return "Entertainment";
    case "GENERAL_MERCHANDISE":
    case "HOME_IMPROVEMENT":
      return "Shopping";
    case "MEDICAL":
    case "PERSONAL_CARE":
      return "Health";
    case "GENERAL_SERVICES":
      return detailed.includes("SUBSCRIPTION") ? "Subscriptions" : "Other";
    case undefined:
    case null:
      break;
    default:
      return "Other";
  }

  // Older Plaid responses use a list like ["Food and Drink", "Restaurants"]
  const legacy = (legacyCategory || []).join(" ").toLowerCase();
  if (!legacy) return "Other";
  if (legacy.includes("transfer") || legacy.includes("payroll") || legacy.includes("deposit")) return null;
  if (legacy.includes("groceries") || legacy.includes("supermarket")) return "Groceries";
  if (legacy.includes("food and drink") || legacy.includes("restaurant")) return "Dining";
  if (legacy.includes("travel") && (legacy.includes("airline") || legacy.includes("lodging"))) return "Travel";
  if (legacy.includes("taxi") || legacy.includes("travel") || legacy.includes("gas")) return "Transportation";
  if (legacy.includes("recreation") || legacy.includes("entertainment")) return "Entertainment";
  if (legacy.includes("shops")) return "Shopping";
  return "Other";
}

const MERCHANT_HINTS = [
  [/walmart|target|costco|safeway|giant|kroger|aldi|whole foods|trader joe|wegmans|lidl|publix|grocery|market/i, "Groceries"],
  [/starbucks|mcdonald|chipotle|subway|pizza|cafe|coffee|restaurant|grill|burger|taco|diner|kitchen/i, "Dining"],
  [/shell|exxon|chevron|bp|sunoco|uber|lyft|metro|parking|transit/i, "Transportation"],
  [/cvs|walgreens|pharmacy|rite aid/i, "Health"],
  [/netflix|spotify|hulu|disney\+|apple\.com|youtube/i, "Subscriptions"],
  [/amazon|best buy|ikea|home depot|lowe/i, "Shopping"],
  [/cinema|theater|theatre|amc|regal/i, "Entertainment"],
];

const RECEIPT_TYPES = {
  "receipt.retailMeal": "Dining",
  "receipt.gas": "Transportation",
  "receipt.parking": "Transportation",
  "receipt.hotel": "Travel",
  "receipt.supplies": "Shopping",
};

// Best guess for a scanned receipt; the user confirms it before saving.
function categoryFromReceipt(merchant, docType) {
  for (const [pattern, name] of MERCHANT_HINTS) {
    if (merchant && pattern.test(merchant)) return name;
  }
  return RECEIPT_TYPES[docType] || "Other";
}

module.exports = { CATEGORIES, categoryFromPlaid, categoryFromReceipt };
