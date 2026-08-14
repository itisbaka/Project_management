import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { dispatch, type ApiRequest } from "./app";

const PORT = Number(process.env.API_PORT ?? 8787);

function readHeaders(req: IncomingMessage): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(req.headers)) {
    out[key] = Array.isArray(value) ? value[0] : value;
  }
  return out;
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

export async function handleNodeRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? "/", "http://localhost");
  
  // Set CORS headers
  res.setHeader("Access-Control-Allow-Origin", "http://localhost:5173");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Demo-User-Id");
  res.setHeader("Access-Control-Allow-Credentials", "true");
  
  // Handle preflight requests
  if (req.method === "OPTIONS") {
    res.statusCode = 200;
    res.end();
    return;
  }
  
  const raw = await readBody(req);
  let body: unknown = undefined;
  if (raw) {
    try {
      body = JSON.parse(raw);
    } catch {
      res.statusCode = 400;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ ok: false, error: "Invalid JSON." }));
      return;
    }
  }
  const apiReq: ApiRequest = {
    method: (req.method ?? "GET").toUpperCase(),
    path: url.pathname,
    headers: readHeaders(req),
    body,
  };
  const result = await dispatch(apiReq);
  res.statusCode = result.status;
  res.setHeader("Content-Type", "application/json");
  
  // Handle cookie headers
  if (result.setCookie) {
    res.setHeader("Set-Cookie", result.setCookie);
  }
  if (result.clearCookie) {
    res.setHeader("Set-Cookie", result.clearCookie);
  }
  
  res.end(JSON.stringify(result.body));
}

const server = createServer((req, res) => {
  void handleNodeRequest(req, res);
});

server.listen(PORT, () => {
  console.log(`API listening on http://127.0.0.1:${PORT}`);
});
