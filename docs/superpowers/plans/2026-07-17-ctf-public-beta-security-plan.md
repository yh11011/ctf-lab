# WhiteHat Lab Public Beta Security Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在不改變 18 課與 36 題學習內容的前提下，解除目前阻止 WhiteHat Lab 對不受信任使用者開放的安全與工程基線問題。

**Architecture:** 主站、無 Docker socket 的 lab gateway、持有 Docker socket 的內部 runner 分成三個信任邊界；主站與 lab 使用不同 origin，lab access 使用一次性 capability 換取 HttpOnly lab cookie。所有主站 mutation API 先驗證 Origin，配額寫入 SQLite；部署改用 Prisma migration、CI 和可重複的安全驗證。

**Tech Stack:** Next.js 16、TypeScript、Prisma SQLite、Vitest、Caddy、Docker Compose、Node.js HTTP gateway、ESLint 9。

---

## 0. File responsibility map

| File | Responsibility |
|---|---|
| `eslint.config.mjs` | Next.js／TypeScript lint 規則 |
| `.github/workflows/ci.yml` | lint、typecheck、test、build、audit、Docker build 閘門 |
| `src/lib/request-security.ts` | unsafe method 的同源驗證與穩定錯誤 |
| `src/lib/rate-limit.ts` | 可注入 store 的持久化 fixed-window 配額 |
| `prisma/schema.prisma` | `RateLimitBucket` 與 lab capability hash |
| `src/lib/runner.ts` | 主站協調 runner、gateway 與 lab launch URL |
| `runner/server.mjs` | 只負責建立／停止容器，不代理公開流量 |
| `gateway/server.mjs` | capability 驗證與 lab HTTP reverse proxy，不持有 Docker socket |
| `gateway/access.mjs` | capability hash、cookie parse、常數時間比較 |
| `deploy/Caddyfile` | `SITE_HOST` 與 `LAB_SITE_HOST` 的 origin 分離 |
| `scripts/verify-public-beta.mjs` | 部署後安全不變量檢查 |

## Task 1: Repair lint and typecheck baseline

**Files:**
- Create: `eslint.config.mjs`
- Modify: `package.json`
- Modify: `package-lock.json`
- Modify: `tests/env.test.ts`
- Test: `tests/env.test.ts`

- [ ] **Step 1: Record the current expected failures**

Run:

```powershell
npm run lint
npx tsc --noEmit
```

Expected before implementation:

- lint fails because `next lint` is not a Next.js 16 command.
- typecheck reports only the two readonly `process.env.NODE_ENV` assignments in `tests/env.test.ts`.

- [ ] **Step 2: Install the lint toolchain that matches this Next.js version**

Run:

```powershell
npm install --save-dev eslint@^9.0.0 eslint-config-next@16.2.9
```

Expected: `package.json` and `package-lock.json` change; install exits 0.

- [ ] **Step 3: Create the flat ESLint configuration**

Create `eslint.config.mjs` with:

```js
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypeScript,
  globalIgnores([".next/**", "node_modules/**", "coverage/**", "prisma/*.db"])
]);
```

- [ ] **Step 4: Replace invalid scripts and make typecheck first-class**

Set the relevant `package.json` scripts to:

```json
{
  "lint": "eslint .",
  "typecheck": "prisma generate && tsc --noEmit",
  "test": "vitest run"
}
```

Keep every other existing script unchanged in this step.

- [ ] **Step 5: Fix environment mutation in the tests**

Replace direct assignment and manual `process.env` restoration with Vitest environment stubs:

```ts
import { afterEach, describe, expect, it, vi } from "vitest";

describe("production readiness env checks", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("rejects placeholder secrets", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "file:/data/whitehat.db");
    vi.stubEnv("PUBLIC_BASE_URL", "https://ctf.example.com");
    vi.stubEnv("COOKIE_SECURE", "true");
    vi.stubEnv("SESSION_SECRET", "replace-with-a-long-random-secret-at-least-32-chars");
    vi.stubEnv("RUNNER_TOKEN", "replace-with-a-long-random-runner-token");

    const { productionReadinessIssues } = await import("@/lib/env");
    expect(productionReadinessIssues()).toContain("SESSION_SECRET is using an insecure default.");
    expect(productionReadinessIssues()).toContain("RUNNER_TOKEN is using an insecure default.");
  });

  it("accepts production-safe settings", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "file:/data/whitehat.db");
    vi.stubEnv("PUBLIC_BASE_URL", "https://ctf.example.com");
    vi.stubEnv("COOKIE_SECURE", "true");
    vi.stubEnv("SESSION_SECRET", "a".repeat(64));
    vi.stubEnv("RUNNER_TOKEN", "b".repeat(64));

    const { productionReadinessIssues } = await import("@/lib/env");
    expect(productionReadinessIssues()).toEqual([]);
  });
});
```

- [ ] **Step 6: Verify the repaired baseline**

Run:

```powershell
npm run lint
npm run typecheck
npm test
```

Expected: all three commands exit 0; 6 test files and 15 tests pass before later tasks add tests.

- [ ] **Step 7: Commit**

```powershell
git add eslint.config.mjs package.json package-lock.json tests/env.test.ts
git commit -m "chore: restore lint and typecheck gates"
```

## Task 2: Establish Prisma migrations and continuous integration

**Files:**
- Create: `prisma/migrations/20260717090000_baseline/migration.sql`
- Create: `prisma/migrations/migration_lock.toml`
- Create: `.github/workflows/ci.yml`
- Create: `tests/deployment-config.test.ts`
- Modify: `package.json`
- Modify: `Dockerfile`
- Modify: `README.md`

- [ ] **Step 1: Write a deployment contract test that fails**

Create `tests/deployment-config.test.ts`:

```ts
import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("deployment contract", () => {
  it("deploys migrations instead of pushing schema at runtime", async () => {
    const packageJson = JSON.parse(await readFile("package.json", "utf8")) as {
      scripts: Record<string, string>;
    };
    expect(packageJson.scripts["start:docker"]).toContain("prisma migrate deploy");
    expect(packageJson.scripts["start:docker"]).not.toContain("prisma db push");
  });

  it("has a CI workflow with all required gates", async () => {
    const ci = await readFile(".github/workflows/ci.yml", "utf8");
    for (const command of ["npm run lint", "npm run typecheck", "npm test", "npm run build", "npm audit --omit=dev"]) {
      expect(ci).toContain(command);
    }
  });
});
```

- [ ] **Step 2: Run the test and confirm the intended failure**

Run:

```powershell
npx vitest run tests/deployment-config.test.ts
```

Expected: FAIL because `.github/workflows/ci.yml` is absent and `start:docker` still contains `prisma db push`.

- [ ] **Step 3: Generate the baseline migration using a disposable SQLite file**

Run from the repository root:

```powershell
$previousDatabaseUrl = $env:DATABASE_URL
$env:DATABASE_URL = 'file:./migration-baseline.db'
npx prisma migrate dev --create-only --name baseline --schema prisma/schema.prisma
$generated = Get-ChildItem -LiteralPath 'prisma/migrations' -Directory | Where-Object { $_.Name -like '*_baseline' } | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if ($generated.Name -ne '20260717090000_baseline') { Move-Item -LiteralPath $generated.FullName -Destination 'prisma/migrations/20260717090000_baseline' }
npx prisma migrate dev --schema prisma/schema.prisma
$env:DATABASE_URL = $previousDatabaseUrl
if (Test-Path -LiteralPath 'prisma/migration-baseline.db') { Remove-Item -LiteralPath 'prisma/migration-baseline.db' }
if (Test-Path -LiteralPath 'prisma/migration-baseline.db-journal') { Remove-Item -LiteralPath 'prisma/migration-baseline.db-journal' }
```

Expected: a timestamped `baseline` migration and `migration_lock.toml` are generated; no disposable database remains. Do not run this against a database containing data.

- [ ] **Step 4: Switch runtime startup to migrations**

Set these `package.json` scripts:

```json
{
  "start:docker": "node scripts/validate-env.mjs && prisma migrate deploy && node server.js",
  "db:migrate": "prisma migrate dev",
  "db:deploy": "prisma migrate deploy"
}
```

Keep `db:push` only for disposable local prototyping; README must no longer recommend it for normal setup.

- [ ] **Step 5: Add the CI workflow**

Create `.github/workflows/ci.yml`:

```yaml
name: ci

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  verify:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    env:
      DATABASE_URL: file:./ci.db
      PUBLIC_BASE_URL: http://localhost:3000
      SESSION_SECRET: ci-session-secret-with-at-least-thirty-two-characters
      RUNNER_TOKEN: ci-runner-token-with-at-least-thirty-two-characters
      COOKIE_SECURE: "false"
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npx prisma migrate deploy
      - run: npm run lint
      - run: npm run typecheck
      - run: npm test
      - run: npm run build
      - run: npm audit --omit=dev
      - run: docker build -t whitehat-web-lab:ci ./challenges/web-lab
      - run: docker build -t whitehat-runner:ci ./runner
      - run: docker build -t whitehat-app:ci .
```

- [ ] **Step 6: Update the local and container migration instructions**

In `README.md`, replace local `npm run db:push` with:

```bash
npm run db:deploy
```

State that schema changes are created with a concrete name such as `npm run db:migrate -- --name add_learning_events` on a development database, while deployment only runs `npm run db:deploy`.

The Dockerfile already copies `prisma` and `scripts`; retain those copies and verify the generated migrations are inside the runtime image.

- [ ] **Step 7: Verify migration and CI contracts**

Run:

```powershell
npx vitest run tests/deployment-config.test.ts
npm run typecheck
npm run build
```

Expected: PASS and build exit 0.

- [ ] **Step 8: Commit**

```powershell
git add prisma/migrations .github/workflows/ci.yml tests/deployment-config.test.ts package.json README.md Dockerfile
git commit -m "chore: add migrations and continuous integration"
```

## Task 3: Enforce same-origin mutation requests

**Files:**
- Create: `src/lib/request-security.ts`
- Create: `tests/request-security.test.ts`
- Modify: `src/app/api/auth/register/route.ts`
- Modify: `src/app/api/auth/login/route.ts`
- Modify: `src/app/api/auth/logout/route.ts`
- Modify: `src/app/api/challenges/[slug]/start/route.ts`
- Modify: `src/app/api/challenges/[slug]/submit/route.ts`
- Modify: `src/app/api/challenges/[slug]/hint/route.ts`
- Modify: `src/app/api/labs/[id]/stop/route.ts`
- Modify: `src/app/api/admin/labs/[id]/stop/route.ts`

- [ ] **Step 1: Write the origin policy tests**

Create `tests/request-security.test.ts`:

```ts
import { afterEach, describe, expect, it, vi } from "vitest";
import { assertSameOrigin, RequestSecurityError } from "@/lib/request-security";

afterEach(() => vi.unstubAllEnvs());

describe("same-origin request policy", () => {
  it("accepts an unsafe request from the configured origin", () => {
    vi.stubEnv("PUBLIC_BASE_URL", "https://ctf.example.com");
    const request = new Request("https://ctf.example.com/api/test", {
      method: "POST",
      headers: { origin: "https://ctf.example.com", "sec-fetch-site": "same-origin" }
    });
    expect(() => assertSameOrigin(request)).not.toThrow();
  });

  it("rejects missing and cross-origin values", () => {
    vi.stubEnv("PUBLIC_BASE_URL", "https://ctf.example.com");
    const missing = new Request("https://ctf.example.com/api/test", { method: "POST" });
    const crossOrigin = new Request("https://ctf.example.com/api/test", {
      method: "POST",
      headers: { origin: "https://evil.example", "sec-fetch-site": "cross-site" }
    });
    expect(() => assertSameOrigin(missing)).toThrow(RequestSecurityError);
    expect(() => assertSameOrigin(crossOrigin)).toThrow(RequestSecurityError);
  });

  it("does not require Origin for safe methods", () => {
    expect(() => assertSameOrigin(new Request("https://ctf.example.com/api/test"))).not.toThrow();
  });
});
```

- [ ] **Step 2: Confirm the test fails because the module is absent**

Run:

```powershell
npx vitest run tests/request-security.test.ts
```

Expected: FAIL with module resolution error for `@/lib/request-security`.

- [ ] **Step 3: Implement the request security helper**

Create `src/lib/request-security.ts`:

```ts
import { publicBaseUrl } from "@/lib/env";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export class RequestSecurityError extends Error {
  readonly status = 403;
  readonly code = "invalid_origin";

  constructor() {
    super("Request origin is not allowed");
  }
}

export function assertSameOrigin(request: Request) {
  if (SAFE_METHODS.has(request.method.toUpperCase())) return;

  const expectedOrigin = new URL(publicBaseUrl()).origin;
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  if (origin !== expectedOrigin || (fetchSite && !["same-origin", "none"].includes(fetchSite))) {
    throw new RequestSecurityError();
  }
}

export function requestSecurityResponse(error: unknown) {
  if (!(error instanceof RequestSecurityError)) return null;
  return Response.json({ error: { code: error.code, message: "請從本站重新執行此操作。" } }, { status: error.status });
}
```

- [ ] **Step 4: Add the guard to every existing mutation route**

For every file listed in this task, import:

```ts
import { assertSameOrigin, requestSecurityResponse } from "@/lib/request-security";
```

Change handlers that currently omit the request argument, such as logout, to accept `request: Request`. Make the first statements of every `POST` handler:

```ts
try {
  assertSameOrigin(request);
} catch (error) {
  return requestSecurityResponse(error) ?? new Response("Forbidden", { status: 403 });
}
```

Do this before authentication, rate limiting, JSON parsing or database access. For `_request`, rename it to `request`.

- [ ] **Step 5: Run focused and regression tests**

Run:

```powershell
npx vitest run tests/request-security.test.ts tests/security.test.ts
npm run typecheck
```

Expected: PASS.

- [ ] **Step 6: Commit**

```powershell
git add src/lib/request-security.ts tests/request-security.test.ts src/app/api
git commit -m "security: enforce same-origin mutations"
```

## Task 4: Remove automatic admin promotion

**Files:**
- Create: `src/lib/registration.ts`
- Create: `tests/registration.test.ts`
- Modify: `src/app/api/auth/register/route.ts`
- Modify: `README.md`

- [ ] **Step 1: Write the registration role test**

Create `tests/registration.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { newUserRole } from "@/lib/registration";

describe("registration role", () => {
  it("always creates a learner", () => {
    expect(newUserRole()).toBe("learner");
  });
});
```

- [ ] **Step 2: Run the test and confirm the missing module failure**

Run `npx vitest run tests/registration.test.ts`.

Expected: FAIL because `@/lib/registration` does not exist.

- [ ] **Step 3: Implement the fixed role policy**

Create `src/lib/registration.ts`:

```ts
export function newUserRole(): "learner" {
  return "learner";
}
```

In `src/app/api/auth/register/route.ts`, import `newUserRole`, delete `const userCount = await prisma.user.count()`, and set:

```ts
role: newUserRole()
```

- [ ] **Step 4: Correct operator documentation**

Replace README's first-user admin statement with this exact flow:

```text
所有公開註冊帳號一律是 learner。建立第一個管理員時，先註冊指定帳號，再由具有主機與 .env 權限的部署人員執行 npm run admin:promote -- admin_account；admin_account 代表實際註冊的管理員帳號。每次提升都必須記錄在部署變更紀錄中。
```

- [ ] **Step 5: Verify no registration path can assign admin**

Run:

```powershell
npx vitest run tests/registration.test.ts
rg -n 'userCount === 0|role:.*admin' src/app/api/auth/register/route.ts src/lib/registration.ts
```

Expected: test PASS and `rg` produces no match.

- [ ] **Step 6: Commit**

```powershell
git add src/lib/registration.ts tests/registration.test.ts src/app/api/auth/register/route.ts README.md
git commit -m "security: require explicit admin promotion"
```

## Task 5: Replace process-memory limits with persistent quotas

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/20260717091000_persistent_rate_limits/migration.sql`
- Modify: `src/lib/rate-limit.ts`
- Modify: `tests/rate-limit.test.ts`
- Modify: `src/app/api/auth/register/route.ts`
- Modify: `src/app/api/auth/login/route.ts`
- Modify: `src/app/api/challenges/[slug]/start/route.ts`
- Modify: `src/app/api/challenges/[slug]/submit/route.ts`

- [ ] **Step 1: Replace the rate-limit test with store-contract tests**

Use this complete `tests/rate-limit.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { createRateLimiter, type RateLimitStore } from "@/lib/rate-limit";

function memoryStore(): RateLimitStore {
  const values = new Map<string, { count: number; resetAt: Date }>();
  return {
    async consume(key, limit, windowMs, now) {
      const current = values.get(key);
      if (!current || current.resetAt <= now) {
        const resetAt = new Date(now.getTime() + windowMs);
        values.set(key, { count: 1, resetAt });
        return { allowed: true, remaining: limit - 1, resetAt };
      }
      if (current.count >= limit) {
        return { allowed: false, remaining: 0, resetAt: current.resetAt };
      }
      current.count += 1;
      return { allowed: true, remaining: limit - current.count, resetAt: current.resetAt };
    }
  };
}

describe("persistent rate limit contract", () => {
  it("blocks after the configured limit", async () => {
    const limiter = createRateLimiter(memoryStore());
    await expect(limiter("login:ip", 2, 60_000)).resolves.toMatchObject({ allowed: true, remaining: 1 });
    await expect(limiter("login:ip", 2, 60_000)).resolves.toMatchObject({ allowed: true, remaining: 0 });
    const blocked = await limiter("login:ip", 2, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Run the test and confirm the missing exports**

Run `npx vitest run tests/rate-limit.test.ts`.

Expected: FAIL because `createRateLimiter` and `RateLimitStore` do not exist.

- [ ] **Step 3: Add the persistent model**

Append to `prisma/schema.prisma`:

```prisma
model RateLimitBucket {
  key       String   @id
  count     Int
  resetAt   DateTime
  updatedAt DateTime @updatedAt

  @@index([resetAt])
}
```

Generate the migration:

```powershell
npx prisma migrate dev --create-only --name persistent_rate_limits
$generated = Get-ChildItem -LiteralPath 'prisma/migrations' -Directory | Where-Object { $_.Name -like '*_persistent_rate_limits' } | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if ($generated.Name -ne '20260717091000_persistent_rate_limits') { Move-Item -LiteralPath $generated.FullName -Destination 'prisma/migrations/20260717091000_persistent_rate_limits' }
npx prisma migrate dev
```

- [ ] **Step 4: Implement the store-backed limiter**

Replace `src/lib/rate-limit.ts` with:

```ts
import { prisma } from "@/lib/db";

export type RateLimitDecision = {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
  retryAfterSeconds: number;
};

export type RateLimitStore = {
  consume(
    key: string,
    limit: number,
    windowMs: number,
    now: Date
  ): Promise<Omit<RateLimitDecision, "retryAfterSeconds">>;
};

const prismaStore: RateLimitStore = {
  async consume(key, limit, windowMs, now) {
    return prisma.$transaction(async (tx) => {
      const current = await tx.rateLimitBucket.findUnique({ where: { key } });
      if (!current || current.resetAt <= now) {
        const resetAt = new Date(now.getTime() + windowMs);
        await tx.rateLimitBucket.upsert({
          where: { key },
          update: { count: 1, resetAt },
          create: { key, count: 1, resetAt }
        });
        return { allowed: true, remaining: limit - 1, resetAt };
      }
      if (current.count >= limit) {
        return { allowed: false, remaining: 0, resetAt: current.resetAt };
      }
      const updated = await tx.rateLimitBucket.update({
        where: { key },
        data: { count: { increment: 1 } }
      });
      return { allowed: true, remaining: limit - updated.count, resetAt: updated.resetAt };
    });
  }
};

export function createRateLimiter(store: RateLimitStore) {
  return async (key: string, limit: number, windowMs: number): Promise<RateLimitDecision> => {
    const now = new Date();
    const decision = await store.consume(key, limit, windowMs, now);
    return {
      ...decision,
      retryAfterSeconds: Math.max(0, Math.ceil((decision.resetAt.getTime() - now.getTime()) / 1000))
    };
  };
}

export const checkRateLimit = createRateLimiter(prismaStore);

export function rateLimitKey(request: Request, suffix: string) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  const ip = request.headers.get("x-real-ip") || forwarded || "unknown";
  return `${suffix}:${ip}`;
}
```

- [ ] **Step 5: Await all limit checks and add authenticated quotas**

Change existing registration and login calls to `await checkRateLimit(...)`.

In the challenge start route, after `requireUser()` add:

```ts
const limited = await checkRateLimit(`lab-start:user:${user.id}`, 10, 60 * 60 * 1000);
if (!limited.allowed) {
  return Response.json({ error: { code: "lab_quota_exceeded" } }, {
    status: 429,
    headers: { "retry-after": String(limited.retryAfterSeconds) }
  });
}
```

In the Flag submit route, after `requireUser()` add the same structure with key `flag-submit:user:${user.id}`, limit 60, and window 60 minutes. Keep the Origin guard before these calls.

- [ ] **Step 6: Verify**

Run:

```powershell
npx vitest run tests/rate-limit.test.ts
npm run typecheck
npm test
```

Expected: PASS.

- [ ] **Step 7: Commit**

```powershell
git add prisma/schema.prisma prisma/migrations src/lib/rate-limit.ts tests/rate-limit.test.ts src/app/api
git commit -m "security: persist abuse quotas"
```

## Task 6: Split the public lab gateway from the Docker runner

**Files:**
- Create: `gateway/access.mjs`
- Create: `gateway/server.mjs`
- Create: `gateway/Dockerfile`
- Create: `tests/gateway-access.test.ts`
- Create: `tests/lab-isolation.test.ts`
- Modify: `runner/server.mjs`
- Modify: `docker-compose.yml`
- Modify: `deploy/Caddyfile`
- Modify: `.env.example`
- Modify: `deploy/production.env.example`
- Modify: `src/lib/env.ts`
- Modify: `scripts/validate-env.mjs`

- [ ] **Step 1: Write capability and topology tests**

Create `tests/gateway-access.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { capabilityHash, readCookie, safeEqual, stripCookie, safeLabSetCookies } from "../gateway/access.mjs";

describe("lab gateway capability", () => {
  it("hashes and compares without exposing the token", () => {
    const hash = capabilityHash("one-time-token");
    expect(hash).not.toContain("one-time-token");
    expect(safeEqual(hash, capabilityHash("one-time-token"))).toBe(true);
    expect(safeEqual(hash, capabilityHash("wrong"))).toBe(false);
  });

  it("reads only the requested cookie", () => {
    expect(readCookie("theme=dark; wl_lab_access=abc; other=1", "wl_lab_access")).toBe("abc");
    expect(stripCookie("theme=dark; wl_lab_access=abc; role=admin", "wl_lab_access")).toBe("theme=dark; role=admin");
    expect(safeLabSetCookies(["role=user; Path=/", "wl_lab_access=forged; Path=/"])).toEqual(["role=user; Path=/"]);
  });
});
```

Create `tests/lab-isolation.test.ts`:

```ts
import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("lab deployment isolation", () => {
  it("routes the lab origin to a gateway without a Docker socket", async () => {
    const compose = await readFile("docker-compose.yml", "utf8");
    const caddy = await readFile("deploy/Caddyfile", "utf8");
    expect(compose).toContain("gateway:");
    expect(compose).toContain("./gateway");
    expect(caddy).toContain("{$LAB_SITE_HOST}");
    expect(caddy).toContain("reverse_proxy gateway:4200");
    expect(caddy).not.toContain('header_up Authorization "Bearer {$RUNNER_TOKEN}"');
  });

  it("does not attach the runner to the public web network", async () => {
    const compose = await readFile("docker-compose.yml", "utf8");
    const runnerBlock = compose.split("  runner:")[1].split("  gateway:")[0];
    expect(runnerBlock).not.toContain("- web");
    expect(runnerBlock).not.toContain("ports:");
    const gatewayBlock = compose.split("  gateway:")[1].split("  caddy:")[0];
    expect(gatewayBlock).not.toContain("docker.sock");
  });
});
```

- [ ] **Step 2: Run tests and confirm missing gateway failures**

Run:

```powershell
npx vitest run tests/gateway-access.test.ts tests/lab-isolation.test.ts
```

Expected: FAIL because `gateway` files and service do not exist.

- [ ] **Step 3: Implement capability primitives**

Create `gateway/access.mjs`:

```js
import { createHash, timingSafeEqual } from "node:crypto";

export function capabilityHash(value) {
  return createHash("sha256").update(String(value)).digest("hex");
}

export function safeEqual(left, right) {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  return a.length === b.length && timingSafeEqual(a, b);
}

export function readCookie(header, name) {
  for (const part of String(header ?? "").split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) return value.join("=");
  }
  return null;
}

export function stripCookie(header, name) {
  return String(header ?? "")
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .filter((part) => part.split("=")[0] !== name)
    .join("; ");
}

export function safeLabSetCookies(values) {
  return values.filter((value) => !String(value).trim().toLowerCase().startsWith("wl_lab_access="));
}
```

- [ ] **Step 4: Create a gateway with separate management and public routes**

Create `gateway/server.mjs` with these invariants implemented as complete handlers:

```js
import http from "node:http";
import { randomBytes } from "node:crypto";
import { capabilityHash, readCookie, safeEqual, stripCookie, safeLabSetCookies } from "./access.mjs";

const PORT = Number(process.env.GATEWAY_PORT ?? 4200);
const TOKEN = process.env.GATEWAY_TOKEN ?? "dev-gateway-token";
const COOKIE_SECURE = process.env.LAB_COOKIE_SECURE === "true";
const instances = new Map();

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", `http://${req.headers.host}`);
    if (url.pathname === "/health") {
      if (!isManagementAuthorized(req)) return send(res, 401, "Unauthorized");
      return json(res, 200, { ok: true, instances: instances.size });
    }
    if (url.pathname === "/instances" && req.method === "POST") {
      if (!isManagementAuthorized(req)) return send(res, 401, "Unauthorized");
      const body = await readJson(req);
      if (!safeId(body.id) || !safeTarget(body.targetHost) || typeof body.accessToken !== "string") {
        return send(res, 400, "Invalid instance registration");
      }
      instances.set(body.id, {
        targetHost: body.targetHost,
        oneTimeHash: capabilityHash(body.accessToken),
        sessionHash: null,
        expiresAt: Number(body.expiresAt)
      });
      return json(res, 200, { ok: true });
    }
    if (url.pathname.startsWith("/instances/") && req.method === "DELETE") {
      if (!isManagementAuthorized(req)) return send(res, 401, "Unauthorized");
      instances.delete(url.pathname.split("/").at(-1));
      return json(res, 200, { ok: true });
    }
    if (url.pathname.startsWith("/lab/")) return proxyLab(req, res, url);
    return send(res, 404, "Not found");
  } catch {
    return send(res, 500, "Gateway error");
  }
});

server.listen(PORT, "0.0.0.0");

function isManagementAuthorized(req) {
  return req.headers.authorization === `Bearer ${TOKEN}`;
}

async function proxyLab(req, res, url) {
  const id = url.pathname.split("/")[2];
  const item = instances.get(id);
  if (!safeId(id) || !item || item.expiresAt <= Date.now()) return send(res, 404, "Lab not found");

  const supplied = url.searchParams.get("access");
  if (supplied && item.oneTimeHash && safeEqual(capabilityHash(supplied), item.oneTimeHash)) {
    const sessionToken = randomBytes(32).toString("base64url");
    item.oneTimeHash = null;
    item.sessionHash = capabilityHash(sessionToken);
    url.searchParams.delete("access");
    res.statusCode = 303;
    res.setHeader("location", `${url.pathname}${url.search}`);
    res.setHeader("set-cookie", `wl_lab_access=${sessionToken}; HttpOnly; SameSite=Strict; Path=/lab/${id}/; Max-Age=1800${COOKIE_SECURE ? "; Secure" : ""}`);
    return res.end();
  }

  const cookie = readCookie(req.headers.cookie, "wl_lab_access");
  if (!cookie || !item.sessionHash || !safeEqual(capabilityHash(cookie), item.sessionHash)) {
    return send(res, 403, "Lab access denied");
  }

  const rest = url.pathname.split("/").slice(3).join("/");
  const upstream = `http://${item.targetHost}:8080/${rest}${url.search}`;
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value && !["host", "connection", "content-length", "authorization", "x-runner-token"].includes(key.toLowerCase())) {
      const normalized = Array.isArray(value) ? value.join(",") : value;
      if (key.toLowerCase() === "cookie") {
        const labCookies = stripCookie(normalized, "wl_lab_access");
        if (labCookies) headers.set("cookie", labCookies);
      } else {
        headers.set(key, normalized);
      }
    }
  }
  const body = ["GET", "HEAD"].includes(req.method ?? "GET") ? undefined : await readRaw(req, 1_048_576);
  const response = await fetch(upstream, { method: req.method, headers, body, redirect: "manual" });
  res.statusCode = response.status;
  response.headers.forEach((value, key) => {
    if (!["transfer-encoding", "content-encoding", "set-cookie"].includes(key.toLowerCase())) res.setHeader(key, value);
  });
  const labSetCookies = safeLabSetCookies(response.headers.getSetCookie());
  if (labSetCookies.length) res.setHeader("set-cookie", labSetCookies);
  res.end(Buffer.from(await response.arrayBuffer()));
}

function safeId(value) {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{8,40}$/.test(value);
}

function safeTarget(value) {
  return typeof value === "string" && /^(?:10\.(?:\d{1,3}\.){2}\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.(?:\d{1,3}\.)\d{1,3}|192\.168\.(?:\d{1,3}\.)\d{1,3})$/.test(value);
}

function readRaw(req, maxBytes = 16_384) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) reject(new Error("Request too large"));
      else chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function readJson(req) {
  return JSON.parse((await readRaw(req)).toString("utf8") || "{}");
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("content-type", "text/plain; charset=utf-8");
  res.end(body);
}

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}
```

Do not add Docker CLI, Docker socket, Prisma, main-site session validation or OpenAI dependencies to the gateway.

- [ ] **Step 5: Remove public proxying from the runner**

In `runner/server.mjs`, delete the `/lab/` branch, `proxyLab`, and all response-forwarding logic. Keep only authenticated `/health`, `POST /instances`, and `DELETE /instances/:id` routes. Change successful instance creation output to include the container IP only for the trusted app:

```js
json(res, { containerId: containerId.trim(), targetHost });
```

- [ ] **Step 6: Add the gateway image and Compose topology**

Create `gateway/Dockerfile`:

```dockerfile
FROM node:22-alpine
WORKDIR /gateway
COPY access.mjs server.mjs ./
USER node
EXPOSE 4200
CMD ["node", "server.mjs"]
```

In `docker-compose.yml`:

- Remove `ports` and `web` from runner.
- Keep runner on `internal` and `labs` and keep its Docker socket mount.
- Add `GATEWAY_URL=http://gateway:4200` and `GATEWAY_TOKEN` to app.
- Add a gateway service between runner and caddy with build `./gateway`, no volumes, networks `web`, `internal`, `labs`, and environment `GATEWAY_TOKEN`, `LAB_COOKIE_SECURE`.
- Change caddy dependency from runner to gateway.

The gateway service body must be:

```yaml
  gateway:
    build: ./gateway
    environment:
      GATEWAY_TOKEN: ${GATEWAY_TOKEN:-dev-gateway-token}
      LAB_COOKIE_SECURE: ${LAB_COOKIE_SECURE:-false}
    healthcheck:
      test: ["CMD", "node", "-e", "fetch('http://127.0.0.1:4200/health',{headers:{authorization:'Bearer '+process.env.GATEWAY_TOKEN}}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
      interval: 30s
      timeout: 10s
      retries: 5
    networks:
      - web
      - internal
      - labs
```

- [ ] **Step 7: Split Caddy origins**

Replace `deploy/Caddyfile` with:

```caddyfile
{$SITE_HOST} {
  encode zstd gzip
  reverse_proxy app:3000
}

{$LAB_SITE_HOST} {
  encode zstd gzip
  @labs path /lab/*
  handle @labs {
    reverse_proxy gateway:4200
  }
  handle {
    respond 404
  }
}
```

There must be no Runner or Gateway bearer token in Caddy environment or headers.

The gateway must strip its reserved `wl_lab_access` cookie before proxying to the intentionally vulnerable lab and must drop any lab response that attempts to set that reserved cookie. Ordinary challenge cookies such as `role`, `session`, and `token` continue to pass through.

- [ ] **Step 8: Add and validate new environment values**

Add these values to local and production examples:

```dotenv
LAB_SITE_HOST=labs.ctf.example.net
LAB_PUBLIC_BASE_URL=https://labs.ctf.example.net
LAB_COOKIE_SECURE=true
GATEWAY_URL=http://gateway:4200
GATEWAY_TOKEN=generate-with-openssl-rand-hex-32
```

Add `gatewayUrl()`, `gatewayToken()`, and `labPublicBaseUrl()` getters to `src/lib/env.ts`. Require `LAB_PUBLIC_BASE_URL` and `GATEWAY_TOKEN`; in production require both public URLs to use HTTPS and to have different origins. Mirror these checks in `scripts/validate-env.mjs`.

- [ ] **Step 9: Verify topology and capability primitives**

Run:

```powershell
npx vitest run tests/gateway-access.test.ts tests/lab-isolation.test.ts tests/env.test.ts
docker compose config
docker build -t whitehat-gateway:plan-test ./gateway
docker build -t whitehat-runner:plan-test ./runner
```

Expected: all exit 0.

- [ ] **Step 10: Commit**

```powershell
git add gateway runner/server.mjs docker-compose.yml deploy/Caddyfile .env.example deploy/production.env.example src/lib/env.ts scripts/validate-env.mjs tests
git commit -m "security: isolate public labs behind a gateway"
```

## Task 7: Issue one-time lab capabilities from the main application

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/20260717092000_lab_capabilities/migration.sql`
- Modify: `src/lib/security.ts`
- Modify: `src/lib/runner.ts`
- Modify: `src/app/api/challenges/[slug]/start/route.ts`
- Create: `src/app/api/labs/[id]/access/route.ts`
- Modify: `src/app/api/labs/[id]/stop/route.ts`
- Modify: `src/app/api/admin/labs/[id]/stop/route.ts`
- Modify: `src/components/ChallengeActions.tsx`
- Create: `tests/lab-capability.test.ts`

- [ ] **Step 1: Write capability URL tests**

Create `tests/lab-capability.test.ts`:

```ts
import { afterEach, describe, expect, it, vi } from "vitest";
import { hashLabAccessToken, makeLabAccessToken } from "@/lib/security";
import { labLaunchUrl } from "@/lib/runner";

afterEach(() => vi.unstubAllEnvs());

describe("lab launch capability", () => {
  it("creates an opaque token and stores only a hash", () => {
    vi.stubEnv("SESSION_SECRET", "s".repeat(64));
    const token = makeLabAccessToken();
    expect(token.length).toBeGreaterThanOrEqual(40);
    expect(hashLabAccessToken(token)).not.toContain(token);
  });

  it("builds the launch URL on the isolated origin", () => {
    vi.stubEnv("LAB_PUBLIC_BASE_URL", "https://labs.example.net");
    expect(labLaunchUrl("instance123", "secret-token")).toBe(
      "https://labs.example.net/lab/instance123/?access=secret-token"
    );
  });
});
```

- [ ] **Step 2: Run and confirm missing export failures**

Run `npx vitest run tests/lab-capability.test.ts`.

Expected: FAIL for missing capability helpers.

- [ ] **Step 3: Persist only the capability hash**

Add to `LabInstance`:

```prisma
accessTokenHash String?
```

Generate migration:

```powershell
npx prisma migrate dev --create-only --name lab_capabilities
$generated = Get-ChildItem -LiteralPath 'prisma/migrations' -Directory | Where-Object { $_.Name -like '*_lab_capabilities' } | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if ($generated.Name -ne '20260717092000_lab_capabilities') { Move-Item -LiteralPath $generated.FullName -Destination 'prisma/migrations/20260717092000_lab_capabilities' }
npx prisma migrate dev
```

- [ ] **Step 4: Add token helpers**

Append to `src/lib/security.ts`:

```ts
export function makeLabAccessToken() {
  return randomBytes(32).toString("base64url");
}

export function hashLabAccessToken(token: string) {
  return createHash("sha256").update(`${sessionSecret()}:lab-access:${token}`).digest("hex");
}
```

- [ ] **Step 5: Coordinate runner and gateway without storing the raw token**

In `src/lib/runner.ts`, import gateway and lab URL getters plus the token helpers. Export:

```ts
export function labLaunchUrl(instanceId: string, accessToken: string) {
  return `${labPublicBaseUrl().replace(/\/$/, "")}/lab/${instanceId}/?access=${encodeURIComponent(accessToken)}`;
}
```

After runner creation returns `{ containerId, targetHost }`, generate a capability, register it with the gateway, save only `hashLabAccessToken(accessToken)` in Prisma, and return `{ instance, launchUrl }`:

```ts
const accessToken = makeLabAccessToken();
const gatewayResponse = await fetch(`${gatewayUrl()}/instances`, {
  method: "POST",
  headers: { "content-type": "application/json", authorization: `Bearer ${gatewayToken()}` },
  body: JSON.stringify({ id, targetHost: body.targetHost, accessToken, expiresAt: expiresAt.getTime() })
});
if (!gatewayResponse.ok) throw new Error("Lab gateway registration failed");

const updated = await prisma.labInstance.update({
  where: { id },
  data: { status: "running", containerId: body.containerId, accessTokenHash: hashLabAccessToken(accessToken) }
});
return { instance: updated, launchUrl: labLaunchUrl(id, accessToken) };
```

Add `refreshLabAccess(userId, instanceId)` that checks ownership and active expiry, generates a new token, re-registers the same `targetHost` through a new authenticated runner endpoint `GET /instances/:id`, updates the hash, and returns `labLaunchUrl`. The runner endpoint must return only to bearer-authenticated management requests.

When stopping a lab, call authenticated `DELETE gateway/instances/:id` before stopping the Docker container. A gateway failure may be logged with the instance id, but not tokens; the database must still mark the instance stopped.

- [ ] **Step 6: Update routes and client state**

The start route must return:

```json
{
  "instance": {
    "id": "instance123",
    "launchUrl": "https://labs.example.net/lab/instance123/?access=...",
    "expiresAt": "ISO-8601"
  }
}
```

Create `POST /api/labs/[id]/access`, applying Origin and ownership checks, and return a newly rotated `launchUrl`. Update `ChallengeActions` so an active lab without an in-memory launch URL shows `取得新的靶場連結`; clicking it calls this endpoint. Rename client property `proxyPath` to `launchUrl` everywhere.

- [ ] **Step 7: Verify**

Run:

```powershell
npx vitest run tests/lab-capability.test.ts tests/lab-isolation.test.ts
npm run typecheck
npm test
```

Expected: PASS. Search must show no raw token field in Prisma:

```powershell
rg -n 'accessToken\s+String|launchUrl\s+String' prisma/schema.prisma
```

Expected: no output.

- [ ] **Step 8: Commit**

```powershell
git add prisma src/lib/security.ts src/lib/runner.ts src/app/api/labs src/app/api/challenges src/components/ChallengeActions.tsx tests/lab-capability.test.ts runner/server.mjs
git commit -m "security: protect labs with one-time capabilities"
```

## Task 8: Add public Beta verification and operational safety checks

**Files:**
- Create: `scripts/verify-public-beta.mjs`
- Create: `docs/operations/public-beta-runbook.md`
- Modify: `package.json`
- Modify: `README.md`
- Modify: `tests/deployment-config.test.ts`
- Modify: `runner/server.mjs`

- [ ] **Step 1: Extend deployment tests with a verifier contract**

Add to `tests/deployment-config.test.ts`:

```ts
it("ships a public beta verifier", async () => {
  const packageJson = JSON.parse(await readFile("package.json", "utf8")) as {
    scripts: Record<string, string>;
  };
  expect(packageJson.scripts["verify:public-beta"]).toBe("node --env-file=.env scripts/verify-public-beta.mjs");
  const verifier = await readFile("scripts/verify-public-beta.mjs", "utf8");
  for (const check of ["main health", "lab origin", "gateway management", "runner management"]) {
    expect(verifier).toContain(check);
  }
});
```

- [ ] **Step 2: Run and confirm failure**

Run `npx vitest run tests/deployment-config.test.ts`.

Expected: FAIL because the script and package command are absent.

- [ ] **Step 3: Create the deployment verifier**

Create `scripts/verify-public-beta.mjs` that performs these exact checks and exits 1 on any failure:

```js
const main = new URL(process.env.PUBLIC_BASE_URL);
const lab = new URL(process.env.LAB_PUBLIC_BASE_URL);
const checks = [];

checks.push(["main health", async () => {
  const response = await fetch(new URL("/api/health", main));
  if (!response.ok) throw new Error(`status ${response.status}`);
}]);

checks.push(["lab origin", async () => {
  if (main.origin === lab.origin) throw new Error("main and lab origins must differ");
  const response = await fetch(new URL("/", lab), { redirect: "manual" });
  if (response.status !== 404) throw new Error(`expected 404, got ${response.status}`);
}]);

checks.push(["gateway management", async () => {
  const response = await fetch(new URL("/instances", lab));
  if (![401, 404].includes(response.status)) throw new Error(`public management status ${response.status}`);
}]);

checks.push(["runner management", async () => {
  const exposed = process.env.RUNNER_PUBLIC_URL;
  if (exposed) throw new Error("RUNNER_PUBLIC_URL must not be configured");
}]);

let failed = false;
for (const [name, run] of checks) {
  try {
    await run();
    console.log(`PASS ${name}`);
  } catch (error) {
    failed = true;
    console.error(`FAIL ${name}: ${error instanceof Error ? error.message : "unknown error"}`);
  }
}
process.exitCode = failed ? 1 : 0;
```

Add:

```json
"verify:public-beta": "node --env-file=.env scripts/verify-public-beta.mjs"
```

- [ ] **Step 4: Bound runner request bodies and errors**

Change runner JSON reads to reject bodies above 16 KiB. Replace any HTTP 500 body derived from `error.message` with stable text `Runner error`; log only a JSON object containing `event`, safe instance id, safe challenge slug and error class. Do not log Docker stderr, flag or request body.

- [ ] **Step 5: Write the operator runbook**

Create `docs/operations/public-beta-runbook.md` with exact commands for:

```powershell
npm ci
npm run env:check
npm run db:deploy
npm run lint
npm run typecheck
npm test
npm run build
docker compose up --build -d
npm run verify:public-beta
docker compose exec app sh scripts/backup-db.sh
```

The runbook must also specify: how to promote an explicit admin; how to stop all labs; how to rotate `SESSION_SECRET`, `RUNNER_TOKEN`, and `GATEWAY_TOKEN`; how to restore the newest backup; and the rollback command `docker compose down` followed by starting the last known-good image tags. Never place real secret values in the document.

- [ ] **Step 6: Run the complete Phase 0 gate**

Run:

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npm audit --omit=dev
docker compose config
docker build -t whitehat-web-lab:phase0 ./challenges/web-lab
docker build -t whitehat-gateway:phase0 ./gateway
docker build -t whitehat-runner:phase0 ./runner
docker build -t whitehat-app:phase0 .
git diff --check
```

Expected: every command exits 0. If Docker is unavailable, Phase 0 is not complete; do not claim the Security Gate passed.

- [ ] **Step 7: Commit**

```powershell
git add scripts/verify-public-beta.mjs docs/operations/public-beta-runbook.md package.json README.md tests/deployment-config.test.ts runner/server.mjs
git commit -m "ops: add public beta security verification"
```

## Phase 0 completion review

- [ ] Confirm `git status --short` is empty.
- [ ] Confirm Caddy has two origins and no injected bearer token.
- [ ] Confirm only runner has `/var/run/docker.sock`.
- [ ] Confirm runner is not attached to `web` and has no published port.
- [ ] Confirm gateway has no Docker socket and rejects management calls without its token.
- [ ] Confirm lab capability query token is consumed once and converted to an HttpOnly cookie.
- [ ] Confirm all existing and new mutation routes call `assertSameOrigin` before side effects.
- [ ] Confirm new registrations are always learners.
- [ ] Confirm rate-limit state survives an app restart in a manual Compose test.
- [ ] Confirm migrations can initialize a fresh database and upgrade a backup copy of the current database.
- [ ] Confirm full Phase 0 gate passes before Phase 1 begins.
