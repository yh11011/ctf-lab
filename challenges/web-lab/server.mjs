import http from "node:http";
import { parse } from "node:querystring";

const slug = process.env.CHALLENGE_SLUG ?? "welcome-flag";
const flag = process.env.FLAG ?? "WHITEHAT{dev}";
const port = Number(process.env.PORT ?? 8080);
const comments = [];

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://lab.local");
  const body = await readBody(req);

  if (url.pathname === "/robots.txt") {
    text(res, `User-agent: *\nDisallow: /hidden-map\nDisallow: /capstone-start\n`);
    return;
  }

  if (url.pathname === "/health") {
    text(res, "ok");
    return;
  }

  route(req, res, url, body);
});

server.listen(port, "0.0.0.0");

const handlers = {
  "jwt-claim-tamper": (req, res) => {
    const cookie = req.headers.cookie ?? "";
    res.setHeader("Set-Cookie", "token=eyJhbGciOiJIUzI1NiJ9.eyJ1c2VyIjoiZ3Vlc3QiLCJyb2xlIjoibGVhcm5lciJ9.sig; Path=/");
    return cookie.includes("eyJ1c2VyIjoiZ3Vlc3QiLCJyb2xlIjoiYWRtaW4ifQ") ? html(res, flag) : home(res, "把 JWT payload 的 role 改成 admin。");
  },
  "jwt-alg-none": (req, res) => {
    const cookie = req.headers.cookie ?? "";
    res.setHeader("Set-Cookie", "token=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJndWVzdCIsInJvbGUiOiJsZWFybmVyIn0.sig; Path=/");
    return cookie.includes("eyJhbGciOiJub25lIn0") && cookie.includes("eyJzdWIiOiJndWVzdCIsInJvbGUiOiJhZG1pbiJ9") ? html(res, flag) : home(res, "這個 server 錯誤接受 alg none。");
  },
  "csrf-dangerous-get": (_req, res, url) => {
    return url.pathname === "/transfer" && url.searchParams.get("to") === "attacker" ? html(res, flag) : html(res, `<h1>Balance</h1><a href="/transfer?to=friend">send gift</a>`);
  },
  "csrf-token-reuse": (req, res, _url, body) => {
    const data = parse(body);
    if (req.method === "POST" && data.csrf === "static-token" && data.action === "promote") return html(res, flag);
    return html(res, `<form method="post"><input type="hidden" name="csrf" value="static-token"><input name="action" value="view"><button>submit</button></form>`);
  },
  "ssrf-local-metadata": (_req, res, url) => {
    const target = url.searchParams.get("url") ?? "";
    return target === "http://127.0.0.1/metadata/flag" ? html(res, flag) : html(res, `<form><input name="url" value="https://example.com"><button>fetch</button></form>`);
  },
  "ssrf-redirect-bypass": (_req, res, url) => {
    const target = url.searchParams.get("url") ?? "";
    return target.includes("safe.example/redirect") && target.includes("127.0.0.1/metadata/flag") ? html(res, flag) : home(res, "Only safe.example is allowed, but redirects are followed.");
  },
  "graphql-introspection": (req, res, _url, body) => {
    if (req.method !== "POST") return html(res, `<h1>GraphQL</h1><p>POST /graphql with query.</p>`);
    if (body.includes("__schema")) return json(res, { data: { __schema: { queryType: { fields: ["viewer", "secretNote"] } } } });
    if (body.includes("secretNote")) return json(res, { data: { secretNote: flag } });
    return json(res, { data: { viewer: "guest" } });
  },
  "graphql-bola": (req, res, _url, body) => {
    if (req.method !== "POST") return html(res, `<h1>GraphQL report</h1><p>Your report id is 200.</p>`);
    return body.includes("201") ? json(res, { data: { report: { owner: "admin", flag } } }) : json(res, { data: { report: { owner: "guest", id: 200 } } });
  },
  "api-mass-assignment": (req, res, _url, body) => {
    const data = parseJson(body);
    if (req.method === "POST" && data?.isAdmin === true) return json(res, { ok: true, flag });
    return html(res, `<script>fetch('/profile',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({displayName:'learner'})})</script><h1>Profile API</h1>`);
  },
  "api-field-level": (_req, res, url) => {
    return url.pathname === "/api/account" && url.searchParams.get("debug") === "true" ? json(res, { user: "guest", privateFlag: flag }) : json(res, { user: "guest" });
  },
  "file-magic-bytes": (req, res, _url, body) => {
    const data = parse(body);
    if (req.method === "POST" && String(data.content ?? "").toLowerCase().startsWith("89504e47")) return html(res, flag);
    return form(res, "Upload content hex", ["content"]);
  },
  "zip-slip": (_req, res, url) => {
    const entry = url.searchParams.get("entry") ?? "";
    return entry === "../public/flag.txt" ? html(res, flag) : html(res, `<form><input name="entry" value="docs/readme.txt"><button>extract</button></form>`);
  },
  "ssti-detect": (_req, res, url) => {
    const name = url.searchParams.get("name") ?? "guest";
    return name.includes("{{7*7}}") ? html(res, `<p>Hello 49</p><strong>${flag}</strong>`) : html(res, `<p>Hello ${escapeHtml(name)}</p>`);
  },
  "ssti-sandbox-escape": (_req, res, url) => {
    const tpl = url.searchParams.get("tpl") ?? "";
    return tpl.includes("{{readSecret()}}") ? html(res, flag) : html(res, `<!-- helper: readSecret() --><form><input name="tpl" value="{{7*7}}"><button>render</button></form>`);
  },
  "chain-token-api": (req, res, url) => {
    const cookie = req.headers.cookie ?? "";
    if (url.pathname === "/api/reports" && cookie.includes("role=admin") && url.searchParams.get("id") === "9001") return json(res, { flag });
    res.setHeader("Set-Cookie", "role=guest; Path=/");
    return html(res, `<h1>Reports</h1><p>Change role cookie to admin, then request /api/reports?id=9001.</p>`);
  },
  "chain-file-ssrf": (_req, res, url) => {
    if (url.pathname === "/config.txt") return text(res, "INTERNAL_FLAG_URL=internal://flag");
    if (url.pathname === "/fetch" && url.searchParams.get("url") === "internal://flag") return html(res, flag);
    return html(res, `<a href="/config.txt">config</a><form action="/fetch"><input name="url"><button>fetch</button></form>`);
  }
};

function route(req, res, url, body) {
  const handler = handlers[slug];
  if (handler) return handler(req, res, url, body);

  if (slug === "welcome-flag") return html(res, `<h1>Welcome</h1><!-- ${flag} -->`);
  if (slug === "robots-map") return url.pathname === "/hidden-map" ? html(res, `<h1>${flag}</h1>`) : home(res, "先看看 /robots.txt。");
  if (slug === "source-diving") return url.pathname === "/api/debug" ? html(res, flag) : html(res, `<script>// debug endpoint: /api/debug</script><h1>Source Diving</h1>`);
  if (slug === "network-header") {
    res.setHeader("X-Flag", flag);
    return home(res, "Flag 在 response header。");
  }
  if (slug === "agent-check") return req.headers["user-agent"] === "WhiteHatBrowser" ? html(res, flag) : home(res, "需要 User-Agent: WhiteHatBrowser");
  if (slug === "method-gate") return req.method === "PUT" && url.pathname === "/gate" ? html(res, flag) : home(res, "PUT /gate 才會打開。");
  if (slug === "cookie-admin") {
    const cookie = req.headers.cookie ?? "";
    res.setHeader("Set-Cookie", "role=user; Path=/");
    return cookie.includes("role=admin") ? html(res, flag) : home(res, "你的 role cookie 目前不是 admin。");
  }
  if (slug === "signed-session") {
    res.setHeader("Set-Cookie", "session=eyJ1c2VyIjoiZ3Vlc3QifQ.fake; Path=/");
    const cookie = req.headers.cookie ?? "";
    return cookie.includes("eyJ1c2VyIjoiYWRtaW4ifQ") ? html(res, flag) : home(res, "session payload 只是 base64url JSON。");
  }
  if (slug === "default-login") {
    const data = parse(body);
    if (req.method === "POST" && data.username === "admin" && data.password === "changeme") return html(res, flag);
    return form(res, "Default Login", ["username", "password"]);
  }
  if (slug === "reset-logic") {
    const data = parse(body);
    if (req.method === "POST" && data.user === "admin") return html(res, `reset token accepted: ${flag}`);
    return html(res, `<form method="post"><input name="user" value="guest"><button>reset</button></form>`);
  }
  if (slug === "sqli-login") {
    const data = parse(body);
    if (req.method === "POST" && String(data.username ?? "").includes("' OR '1'='1")) return html(res, flag);
    return form(res, "SQLi Login", ["username", "password"]);
  }
  if (slug === "sqli-union") {
    const q = url.searchParams.get("q") ?? "";
    return q.toLowerCase().includes("union") ? html(res, `<p>flag | ${flag}</p>`) : html(res, `<form><input name="q"><button>search</button></form><p>No rows</p>`);
  }
  if (slug === "reflected-xss") {
    const name = url.searchParams.get("name") ?? "guest";
    return name.includes("<script>alert(1)</script>") ? html(res, `${name}<p>${flag}</p>`) : html(res, `<p>Hello ${name}</p>`);
  }
  if (slug === "stored-xss") {
    const data = parse(body);
    if (req.method === "POST" && data.comment) comments.push(String(data.comment));
    const hit = comments.some((comment) => comment.includes("onerror=alert(1)"));
    return html(res, `<form method="post"><input name="comment"><button>post</button></form>${comments.map((c) => `<p>${c}</p>`).join("")}${hit ? `<strong>${flag}</strong>` : ""}`);
  }
  if (slug === "invoice-idor") {
    if (url.pathname === "/invoice/1002") return html(res, `admin invoice: ${flag}`);
    return html(res, `<a href="/invoice/1001">your invoice</a>`);
  }
  if (slug === "profile-idor") {
    if (url.pathname === "/api/profile" && url.searchParams.get("id") === "1") return html(res, `admin note: ${flag}`);
    return html(res, `<script>fetch('/api/profile?id=2')</script><h1>Profile</h1>`);
  }
  if (slug === "path-traversal") {
    const file = url.searchParams.get("file") ?? "readme.txt";
    return file.includes("../flag.txt") ? html(res, flag) : html(res, `<p>Reading ${escapeHtml(file)}: training notes</p>`);
  }
  if (slug === "upload-filter") {
    const data = parse(body);
    if (req.method === "POST" && String(data.filename ?? "").endsWith(".php.txt")) return html(res, flag);
    return form(res, "Upload filename", ["filename"]);
  }
  if (slug === "capstone-enum") {
    if (url.pathname === "/capstone-start" && req.headers["x-lab-key"] === "open-sesame" && (req.headers.cookie ?? "").includes("role=learner-admin")) return html(res, flag);
    return home(res, "robots -> X-Lab-Key: open-sesame -> role cookie。");
  }
  if (slug === "capstone-chain") {
    const q = url.searchParams.get("q") ?? "";
    if (url.pathname === "/search" && q.toLowerCase().includes("union")) return html(res, "admin id: 7331");
    if (url.pathname === "/report" && url.searchParams.get("id") === "7331") return html(res, flag);
    return html(res, `<form action="/search"><input name="q"><button>search</button></form>`);
  }
  home(res, "Unknown challenge");
}

function home(res, message) {
  html(res, `<h1>${escapeHtml(slug)}</h1><p>${escapeHtml(message)}</p>`);
}

function form(res, title, fields) {
  html(res, `<h1>${escapeHtml(title)}</h1><form method="post">${fields.map((f) => `<input name="${f}" placeholder="${f}">`).join("")}<button>submit</button></form>`);
}

function html(res, body) {
  res.setHeader("content-type", "text/html; charset=utf-8");
  res.end(`<!doctype html><html><head><title>Lab</title><style>body{font-family:Arial,sans-serif;margin:40px;line-height:1.6}input,button{padding:10px;margin:6px}</style></head><body>${body}</body></html>`);
}

function text(res, body) {
  res.setHeader("content-type", "text/plain; charset=utf-8");
  res.end(body);
}

function json(res, body) {
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
  });
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

function parseJson(body) {
  try {
    return JSON.parse(body || "{}");
  } catch {
    return null;
  }
}
