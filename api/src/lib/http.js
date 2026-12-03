// ============================================================
// NEXORA - small helpers shared by every HTTP function
// ============================================================

// Throw one of these to answer with a specific status and message.
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Wraps a handler so one failing request never crashes the app:
// known errors become clean 4xx answers, anything else a logged 500.
function handle(name, handler) {
  return async (request, context) => {
    try {
      const result = await handler(request, context);
      return isResponse(result) ? result : { status: 200, jsonBody: result };
    } catch (error) {
      if (error instanceof HttpError) {
        return { status: error.status, jsonBody: { error: error.message } };
      }
      context.error(name + " failed: " + (error.stack || error.message));
      return { status: 500, jsonBody: { error: error.message || "Unexpected server error" } };
    }
  };
}

// A handler either returns plain data (sent as JSON with status 200) or a
// full response such as { status: 201, jsonBody: ... }.
const RESPONSE_KEYS = ["status", "jsonBody", "body", "headers"];
function isResponse(value) {
  return Boolean(value) && Number.isInteger(value.status) &&
    Object.keys(value).every((key) => RESPONSE_KEYS.includes(key));
}

async function readJson(request) {
  try {
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error();
    return body;
  } catch {
    throw new HttpError(400, "Request body must be a JSON object");
  }
}

module.exports = { HttpError, handle, readJson };
