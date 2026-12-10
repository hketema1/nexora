// ============================================================
// NEXORA - Receipt upload and AI reading
//   POST /api/receipts   body: the image/PDF bytes, Content-Type: image/jpeg|image/png|application/pdf
//        -> saves the file in Blob Storage, reads it with Document Intelligence,
//           returns { blobName, extracted: { merchant, amountCents, date, category } }
//        The user checks/fixes those fields, then saves them with POST /api/transactions.
//   GET  /api/receipts/{folder}/{file}  -> the stored image, for viewing it later
// Signed-in users only; each user's files live in their own folder (blob.js).
// ============================================================

const { app } = require("@azure/functions");
const { uploadReceipt, downloadReceipt } = require("../lib/blob");
const docintel = require("../lib/docintel");
const { HttpError } = require("../lib/http");
const { withUser } = require("../lib/auth");

const MAX_BYTES = 4 * 1024 * 1024; // 4 MB (also the Document Intelligence free-tier limit)

app.http("uploadReceipt", {
  route: "receipts",
  methods: ["POST"],
  authLevel: "anonymous",
  handler: withUser("uploadReceipt", async (request, context, user) => {
    const contentType = (request.headers.get("content-type") || "").split(";")[0].trim();
    const buffer = Buffer.from(await request.arrayBuffer());
    if (!buffer.length) throw new HttpError(400, "No file was sent");
    if (buffer.length > MAX_BYTES) throw new HttpError(413, "Receipts must be 4 MB or smaller");

    const blobName = await uploadReceipt(user.userId, buffer, contentType);

    // The image is already safe in storage. If the AI step fails, the user
    // can still type the details in by hand, so report it as a warning.
    let extracted = null;
    let warning = null;
    if (!docintel.configured()) {
      warning = "Receipt reading is not configured (DOCINTEL_ENDPOINT / DOCINTEL_KEY). Enter the details by hand.";
    } else {
      try {
        extracted = await docintel.analyzeReceipt(buffer);
      } catch (error) {
        context.warn("Receipt analysis failed: " + error.message);
        warning = "The receipt was saved but could not be read automatically. Enter the details by hand.";
      }
    }
    return { status: 201, jsonBody: { blobName, extracted, warning } };
  }),
});

app.http("getReceipt", {
  route: "receipts/{folder}/{file}",
  methods: ["GET"],
  authLevel: "anonymous",
  handler: withUser("getReceipt", async (request, context, user) => {
    const { folder, file } = request.params;
    if (!/^\d{4}-\d{2}$/.test(folder) || !/^[0-9a-f-]{36}\.(jpg|png|pdf)$/.test(file)) {
      throw new HttpError(400, "Not a valid receipt name");
    }
    const { buffer, contentType } = await downloadReceipt(user.userId, folder + "/" + file);
    return {
      status: 200,
      body: buffer,
      headers: { "Content-Type": contentType, "Cache-Control": "private, max-age=3600" },
    };
  }),
});
