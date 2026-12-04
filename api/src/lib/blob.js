// ============================================================
// NEXORA - Receipt images in Azure Blob Storage
//
// Connection: the STORAGE_CONNECTION app setting. If it is not set, the
// Function App's own storage account (AzureWebJobsStorage) is used, which
// already exists in nexora-rg. The "receipts" container is private and is
// created on first use; images are read back only through this API.
// ============================================================

const crypto = require("crypto");
const { BlobServiceClient } = require("@azure/storage-blob");
const { HttpError } = require("./http");

const CONTAINER_NAME = "receipts";
const TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "application/pdf": "pdf",
};
const CONTENT_TYPES = Object.fromEntries(Object.entries(TYPES).map(([type, ext]) => [ext, type]));

function connectionString() {
  const value = process.env.STORAGE_CONNECTION || process.env.AzureWebJobsStorage || "";
  // Identity-based storage settings are not connection strings; ignore them.
  return value.includes("AccountKey=") || value.startsWith("UseDevelopmentStorage") ? value : "";
}

function receiptStorageConfigured() {
  return Boolean(connectionString());
}

let containerPromise = null;

function receipts() {
  if (!containerPromise) {
    containerPromise = (async () => {
      const cs = connectionString();
      if (!cs) {
        throw new HttpError(503, "Receipt storage is not configured: add a STORAGE_CONNECTION app setting.");
      }
      const container = BlobServiceClient.fromConnectionString(cs).getContainerClient(CONTAINER_NAME);
      await container.createIfNotExists(); // private: no public access
      return container;
    })().catch((error) => {
      containerPromise = null;
      throw error;
    });
  }
  return containerPromise;
}

// Saves the file as "2026-12/<random id>.jpg" and returns that name.
async function uploadReceipt(buffer, contentType) {
  const ext = TYPES[contentType];
  if (!ext) throw new HttpError(415, "Receipts must be JPEG, PNG or PDF");
  const now = new Date();
  const folder = now.getUTCFullYear() + "-" + String(now.getUTCMonth() + 1).padStart(2, "0");
  const name = folder + "/" + crypto.randomUUID() + "." + ext;
  const container = await receipts();
  await container.getBlockBlobClient(name).uploadData(buffer, {
    blobHTTPHeaders: { blobContentType: contentType },
  });
  return name;
}

async function downloadReceipt(name) {
  const container = await receipts();
  try {
    const buffer = await container.getBlockBlobClient(name).downloadToBuffer();
    return { buffer, contentType: CONTENT_TYPES[name.split(".").pop()] || "application/octet-stream" };
  } catch (error) {
    if (error.statusCode === 404) throw new HttpError(404, "Receipt not found");
    throw error;
  }
}

module.exports = { uploadReceipt, downloadReceipt, receiptStorageConfigured, TYPES };
