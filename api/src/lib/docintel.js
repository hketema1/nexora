// ============================================================
// NEXORA - Reads a receipt with Azure AI Document Intelligence
// (prebuilt "receipt" model, REST API v4: 2024-11-30)
//
// App settings: DOCINTEL_ENDPOINT (https://<name>.cognitiveservices.azure.com/)
//               DOCINTEL_KEY
// ============================================================

const { categoryFromReceipt } = require("./categories");

const API_VERSION = "2024-11-30";
const POLL_MS = 1000;
const MAX_POLLS = 30;

function configured() {
  return Boolean(process.env.DOCINTEL_ENDPOINT && process.env.DOCINTEL_KEY);
}

async function analyzeReceipt(buffer) {
  const endpoint = process.env.DOCINTEL_ENDPOINT.replace(/\/+$/, "");
  const key = process.env.DOCINTEL_KEY;
  const url = `${endpoint}/documentintelligence/documentModels/prebuilt-receipt:analyze?api-version=${API_VERSION}`;

  // Step 1: send the file. The service answers 202 with a URL to check.
  const start = await fetch(url, {
    method: "POST",
    headers: { "Ocp-Apim-Subscription-Key": key, "Content-Type": "application/octet-stream" },
    body: buffer,
  });
  if (start.status !== 202) {
    const detail = (await start.text()).slice(0, 300);
    throw new Error(`Document Intelligence answered ${start.status}: ${detail}`);
  }
  const resultUrl = start.headers.get("operation-location");

  // Step 2: wait for the analysis to finish (usually 2-5 seconds).
  for (let i = 0; i < MAX_POLLS; i++) {
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    const poll = await fetch(resultUrl, { headers: { "Ocp-Apim-Subscription-Key": key } });
    const body = await poll.json();
    if (body.status === "succeeded") return parseReceipt(body.analyzeResult);
    if (body.status === "failed") {
      throw new Error("Document Intelligence could not read this receipt");
    }
  }
  throw new Error("Document Intelligence took too long to answer");
}

// Picks merchant, total and date out of the model's answer.
function parseReceipt(analyzeResult) {
  const doc = (analyzeResult && analyzeResult.documents && analyzeResult.documents[0]) || {};
  const fields = doc.fields || {};
  const merchant = (fields.MerchantName && (fields.MerchantName.valueString || fields.MerchantName.content)) || "";
  const total = fields.Total && (fields.Total.valueCurrency ? fields.Total.valueCurrency.amount : fields.Total.valueNumber);
  const date = (fields.TransactionDate && fields.TransactionDate.valueDate) || null;
  return {
    merchant: merchant.trim(),
    amountCents: typeof total === "number" ? Math.round(total * 100) : null,
    date: date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
    category: categoryFromReceipt(merchant, doc.docType),
    confidence: typeof doc.confidence === "number" ? Math.round(doc.confidence * 100) : null,
  };
}

module.exports = { configured, analyzeReceipt, parseReceipt };
