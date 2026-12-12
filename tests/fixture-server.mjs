import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const root = process.cwd();
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    let relative;
    if (pathname.startsWith("/bambu_lab/images/")) {
      relative = `dist/images/${pathname.slice("/bambu_lab/images/".length)}`;
    } else {
      relative = pathname.replace(/^\//, "");
    }
    const file = normalize(join(root, relative || "tests/fixtures/card-fixture.html"));
    if (!file.startsWith(root) || !(await stat(file)).isFile()) throw new Error("Not found");
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": mime[extname(file)] || "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not found");
  }
}).listen(4173, "127.0.0.1", () => {
  console.log("Test fixture server listening on http://127.0.0.1:4173");
});
