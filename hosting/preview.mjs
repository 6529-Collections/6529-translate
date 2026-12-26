// Local preview of a generated tree. Never expose the checkout itself.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";

const build = process.argv[2] || "sample";
if (!/^(sample|[0-9a-f]{40})$/.test(build))
  throw Error("Expected sample or a commit ID");
const root = new URL("../dist/" + build + "/", import.meta.url);
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".mjs": "application/javascript",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".xml": "application/xml",
};
await readFile(new URL("index.html", root));
const server = createServer(async (req, res) => {
  let path = req.url.split("?")[0];
  if (
    !["GET", "HEAD"].includes(req.method) ||
    !/^\/[a-zA-Z0-9_./-]*$/.test(path) ||
    path.includes("..") ||
    path.includes("//")
  ) {
    res.writeHead(400).end();
    return;
  }
  if (path.endsWith("/")) path += "index.html";
  if (!extname(path)) path += ".html";
  let body;
  try {
    body = await readFile(new URL(path.slice(1), root));
  } catch {
    res.statusCode = 404;
    path = "/404.html";
    body = await readFile(new URL("404.html", root)).catch(
      () => "Missing build",
    );
  }
  res.setHeader(
    "Content-Type",
    types[extname(path)] || "application/octet-stream",
  );
  res.setHeader("Cache-Control", "no-store");
  res.end(body);
});
server.listen(0, "127.0.0.1", () =>
  console.log("http://127.0.0.1:" + server.address().port),
);
