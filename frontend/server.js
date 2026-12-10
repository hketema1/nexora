// ============================================================
// NEXORA web server (based on the INST347 counter starter)
// App Service runs "npm start", which runs this file.
//   /config   -> tells the page where the API is (API_BASE app setting) and
//                which sign-in tenant to use (AUTH_TENANT_SUBDOMAIN,
//                AUTH_TENANT_ID, AUTH_CLIENT_ID: public ids, not secrets)
//   /assets/* -> the built React app (made by `npm run build` into dist/)
//   anything else -> dist/index.html, so the React app can load
// No packages needed - it only uses what comes with Node.js.
// ============================================================

const http = require("http");
const fs = require("fs");
const path = require("path");

// App Service tells us which port to listen on through the PORT variable
const port = process.env.PORT || 8080;
const root = path.join(__dirname, "dist");

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".json": "application/json",
};

function send(response, filePath, status = 200) {
  fs.readFile(filePath, (error, contents) => {
    if (error) {
      response.writeHead(500, { "Content-Type": "text/plain" });
      response.end("The app is not built yet: run `npm run build` in frontend/.");
      return;
    }
    const ext = path.extname(filePath);
    response.writeHead(status, {
      "Content-Type": TYPES[ext] || "application/octet-stream",
      // Built files have a content hash in their name, so they can be cached for long.
      "Cache-Control": filePath.includes(path.sep + "assets" + path.sep) ? "public, max-age=31536000, immutable" : "no-cache",
      "X-Content-Type-Options": "nosniff",
    });
    response.end(contents);
  });
}

http
  .createServer((request, response) => {
    let urlPath;
    try {
      urlPath = decodeURIComponent(request.url.split("?")[0]);
    } catch {
      response.writeHead(400, { "Content-Type": "text/plain" });
      response.end("Bad request");
      return;
    }

    // The page asks here for the API address. It lives in an app setting,
    // not in the code, so each copy of the app can point at its own API.
    if (urlPath === "/config") {
      response.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-cache" });
      response.end(JSON.stringify({
        apiBase: process.env.API_BASE || "",
        authTenantSubdomain: process.env.AUTH_TENANT_SUBDOMAIN || "",
        authTenantId: process.env.AUTH_TENANT_ID || "",
        authClientId: process.env.AUTH_CLIENT_ID || "",
      }));
      return;
    }

    // A real file from the build (never anything outside dist/)
    const filePath = path.join(root, path.normalize(urlPath));
    if (filePath.startsWith(root + path.sep) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      send(response, filePath);
      return;
    }

    // A missing built file really doesn't exist: a clear 404 beats sending
    // the page back for it, which hides mistakes.
    if (urlPath.startsWith("/assets/") || path.extname(urlPath)) {
      response.writeHead(404, { "Content-Type": "text/plain" });
      response.end("Not found: " + urlPath);
      return;
    }

    send(response, path.join(root, "index.html"));
  })
  .listen(port, () => console.log("Website running on port " + port));
