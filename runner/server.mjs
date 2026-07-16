import http from "node:http";
import { spawn } from "node:child_process";

const PORT = Number(process.env.RUNNER_PORT ?? 4100);
const TOKEN = process.env.RUNNER_TOKEN ?? "dev-runner-token";
const NETWORK = process.env.LAB_NETWORK ?? "whitehat-lab-labs";
const IMAGE = process.env.LAB_IMAGE ?? "whitehat-web-lab:latest";
const instances = new Map();
const ALLOWED_SLUGS = new Set([
  "welcome-flag",
  "robots-map",
  "source-diving",
  "network-header",
  "agent-check",
  "method-gate",
  "cookie-admin",
  "signed-session",
  "default-login",
  "reset-logic",
  "sqli-login",
  "sqli-union",
  "reflected-xss",
  "stored-xss",
  "invoice-idor",
  "profile-idor",
  "path-traversal",
  "upload-filter",
  "capstone-enum",
  "capstone-chain",
  "jwt-claim-tamper",
  "jwt-alg-none",
  "csrf-dangerous-get",
  "csrf-token-reuse",
  "ssrf-local-metadata",
  "ssrf-redirect-bypass",
  "graphql-introspection",
  "graphql-bola",
  "api-mass-assignment",
  "api-field-level",
  "file-magic-bytes",
  "zip-slip",
  "ssti-detect",
  "ssti-sandbox-escape",
  "chain-token-api",
  "chain-file-ssrf"
]);

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", `http://${req.headers.host}`);
    const isManagementRoute = url.pathname === "/instances" || url.pathname.startsWith("/instances/") || url.pathname === "/health";
    if (isManagementRoute && !isAuthorized(req)) {
      send(res, 401, "Unauthorized");
      return;
    }
    if (req.method === "GET" && url.pathname === "/health") {
      json(res, { ok: true, instances: instances.size });
      return;
    }

    if (req.method === "POST" && url.pathname === "/instances") {
      const body = await readJson(req);
      const id = safeId(body.id);
      const slug = safeSlug(body.slug);
      const ttlSeconds = Math.min(Number(body.ttlSeconds ?? 1800), 3600);
      if (!id || !slug || typeof body.flag !== "string") {
        send(res, 400, "Invalid instance request");
        return;
      }
      if (!ALLOWED_SLUGS.has(slug)) {
        send(res, 400, "Challenge slug is not allowed");
        return;
      }
      const containerName = `whitehat-lab-${id}`;
      const expiresAt = String(Date.now() + ttlSeconds * 1000);
      await docker(["rm", "-f", containerName]).catch(() => undefined);
      const containerId = await docker([
        "run",
        "-d",
        "--rm",
        "--name",
        containerName,
        "--label",
        "whitehat.lab=true",
        "--label",
        `whitehat.lab.instance=${id}`,
        "--label",
        `whitehat.lab.expiresAt=${expiresAt}`,
        "--network",
        NETWORK,
        "--memory",
        "128m",
        "--cpus",
        "0.25",
        "--pids-limit",
        "64",
        "--cap-drop",
        "ALL",
        "--security-opt",
        "no-new-privileges",
        "--read-only",
        "--tmpfs",
        "/tmp:rw,noexec,nosuid,size=16m",
        "-e",
        `CHALLENGE_SLUG=${slug}`,
        "-e",
        `FLAG=${body.flag}`,
        IMAGE
      ]);
      const targetHost = await containerIp(containerName);
      await waitForLabReady(targetHost);
      const timer = setTimeout(() => stopInstance(id), ttlSeconds * 1000);
      instances.set(id, { containerName, targetHost, timer });
      json(res, { containerId: containerId.trim() });
      return;
    }

    if (req.method === "DELETE" && url.pathname.startsWith("/instances/")) {
      const id = safeId(url.pathname.split("/").at(-1));
      if (!id) {
        send(res, 400, "Invalid id");
        return;
      }
      await stopInstance(id);
      json(res, { ok: true });
      return;
    }

    if (url.pathname.startsWith("/lab/")) {
      await proxyLab(req, res, url);
      return;
    }

    send(res, 404, "Not found");
  } catch (error) {
    send(res, 500, error instanceof Error ? error.message : "Runner error");
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`whitehat runner listening on ${PORT}`);
});

cleanupAllRunnerContainers()
  .then((count) => {
    if (count > 0) console.log(`cleaned ${count} stale lab container(s)`);
  })
  .catch((error) => console.error(error));

setInterval(() => {
  cleanupExpiredContainers().catch((error) => console.error(error));
}, 60 * 1000).unref();

function isAuthorized(req) {
  const header = req.headers.authorization ?? "";
  return header === `Bearer ${TOKEN}`;
}

async function proxyLab(req, res, url) {
  const [, , id, ...rest] = url.pathname.split("/");
  if (!safeId(id)) {
    send(res, 400, "Invalid lab id");
    return;
  }
  const item = instances.get(id);
  if (!item?.targetHost) {
    send(res, 404, "Lab instance not found");
    return;
  }
  const upstreamPath = `/${rest.join("/")}${url.search}`;
  const target = `http://${item.targetHost}:8080${upstreamPath}`;
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value && !["host", "connection", "content-length"].includes(key.toLowerCase())) {
      headers.set(key, Array.isArray(value) ? value.join(",") : value);
    }
  }
  const body = ["GET", "HEAD"].includes(req.method ?? "GET") ? undefined : await readRaw(req);
  let response;
  try {
    response = await fetch(target, { method: req.method, headers, body, redirect: "manual" });
  } catch (error) {
    console.error(`lab proxy failed for ${id}:`, error);
    send(res, 503, "Lab is still starting");
    return;
  }
  res.statusCode = response.status;
  response.headers.forEach((value, key) => {
    if (!["transfer-encoding", "content-encoding"].includes(key.toLowerCase())) {
      res.setHeader(key, value);
    }
  });
  const buffer = Buffer.from(await response.arrayBuffer());
  res.end(buffer);
}

async function stopInstance(id) {
  const item = instances.get(id);
  if (item?.timer) clearTimeout(item.timer);
  instances.delete(id);
  await docker(["rm", "-f", `whitehat-lab-${id}`]).catch(() => undefined);
}

async function cleanupAllRunnerContainers() {
  const ids = await docker(["ps", "-aq", "--filter", "label=whitehat.lab=true"]).catch(() => "");
  const containers = ids.split(/\s+/).filter(Boolean);
  if (!containers.length) return 0;
  await docker(["rm", "-f", ...containers]).catch(() => undefined);
  return containers.length;
}

async function cleanupExpiredContainers() {
  const output = await docker(["ps", "-q", "--filter", "label=whitehat.lab=true", "--format", "{{.ID}} {{.Label \"whitehat.lab.expiresAt\"}}"]).catch(() => "");
  const now = Date.now();
  const expired = output
    .split("\n")
    .map((line) => line.trim().split(/\s+/))
    .filter(([id, expiresAt]) => id && Number(expiresAt) <= now)
    .map(([id]) => id);
  if (expired.length) {
    await docker(["rm", "-f", ...expired]).catch(() => undefined);
  }
  return expired.length;
}

function docker(args) {
  return new Promise((resolve, reject) => {
    const child = spawn("docker", args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("close", (code) => {
      if (code === 0) resolve(stdout);
      else reject(new Error(stderr || `docker ${args.join(" ")} failed`));
    });
  });
}

async function containerIp(containerName) {
  const output = await docker(["inspect", "-f", `{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}`, containerName]);
  const ip = output.trim();
  if (!ip) throw new Error(`No container IP for ${containerName}`);
  return ip;
}

async function waitForLabReady(targetHost) {
  const target = `http://${targetHost}:8080/`;
  const deadline = Date.now() + 10_000;
  let lastError;

  while (Date.now() < deadline) {
    try {
      const response = await fetch(target, { method: "GET", redirect: "manual" });
      await response.arrayBuffer();
      if (response.status < 500) return;
      lastError = new Error(`status ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    await sleep(250);
  }

  throw new Error(`Lab container did not become ready: ${lastError instanceof Error ? lastError.message : "unknown error"}`);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function safeId(value) {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{8,40}$/.test(value) ? value : null;
}

function safeSlug(value) {
  return typeof value === "string" && /^[a-z0-9-]{3,60}$/.test(value) ? value : null;
}

function readRaw(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks)));
  });
}

async function readJson(req) {
  const raw = await readRaw(req);
  return JSON.parse(raw.toString("utf8") || "{}");
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("content-type", "text/plain; charset=utf-8");
  res.end(body);
}

function json(res, body) {
  res.statusCode = 200;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}
