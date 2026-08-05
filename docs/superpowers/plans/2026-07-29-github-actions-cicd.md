# GitHub Actions CI/CD Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a GitHub Actions pipeline that validates every pull request and deploys an exact, tested `main` commit to the production Docker Compose server with pinned SSH identity, health checks, serialization, and automatic rollback.

**Architecture:** A repository contract test locks down the security-sensitive workflow and deployment invariants. GitHub-hosted runners execute the Node/Prisma test battery, then a protected `production` job invokes a versioned Bash deployment script over SSH. The script owns server preflight checks, immutable-SHA checkout, Docker Compose update, health verification, deployment-state recording, and rollback while preserving `.env` and named volumes.

**Tech Stack:** GitHub Actions, Node.js 22, npm, Vitest, TypeScript, Prisma, ESLint 9, Bash, OpenSSH, Git, Docker Compose, Caddy

---

## File map

- Create `.github/workflows/ci-cd.yml`: CI triggers, permissions, concurrency, SSH setup, and production deployment orchestration.
- Create `scripts/deploy-production.sh`: the only server-side deployment entrypoint; validates inputs, updates the Compose stack, verifies health, and rolls back.
- Create `tests/cicd.test.ts`: repository-level security and behavior contract for the workflow and deployment script.
- Create `eslint.config.mjs`: supported ESLint flat configuration for Next.js and TypeScript.
- Modify `package.json`: replace the removed `next lint` command and add explicit `typecheck` and CI scripts.
- Modify `package-lock.json`: lock ESLint packages installed by npm.
- Modify `README.md`: document GitHub environment secrets, one-time server preparation, deployment behavior, and recovery commands.

### Task 1: Restore deterministic lint and CI commands

**Files:**
- Create: `eslint.config.mjs`
- Modify: `package.json`
- Modify: `package-lock.json`

- [ ] **Step 1: Prove the current lint command is broken**

Run:

```powershell
npm run lint
```

Expected: FAIL because Next.js 16 no longer provides the `next lint` subcommand.

- [ ] **Step 2: Install the matching lint toolchain**

Run:

```powershell
npm install --save-dev eslint@^9 eslint-config-next@16.2.9
```

Expected: `package.json` and `package-lock.json` add ESLint without changing application dependencies.

- [ ] **Step 3: Add the flat ESLint configuration**

Create `eslint.config.mjs`:

```js
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypeScript,
  globalIgnores([
    ".next/**",
    "coverage/**",
    "dist/**",
    "next-env.d.ts"
  ])
]);
```

- [ ] **Step 4: Replace package scripts with explicit CI commands**

Set these entries in `package.json`:

```json
{
  "scripts": {
    "lint": "eslint .",
    "typecheck": "tsc --noEmit",
    "ci": "npm run lint && npm run typecheck && npm test && npm run build"
  }
}
```

Keep every existing script not shown above unchanged.

- [ ] **Step 5: Verify the commands**

Run:

```powershell
npm run lint
npm run typecheck
```

Expected: both commands exit 0. If ESLint reveals existing violations, make only focused lint fixes required by the new supported configuration and rerun both commands.

- [ ] **Step 6: Commit**

```powershell
git add eslint.config.mjs package.json package-lock.json
git commit -m "build: add deterministic lint and CI commands"
```

### Task 2: Define failing CI/CD security contracts

**Files:**
- Create: `tests/cicd.test.ts`

- [ ] **Step 1: Write the workflow and script contract test**

Create `tests/cicd.test.ts`:

```ts
import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

async function source(path: string) {
  return readFile(path, "utf8");
}

describe("CI/CD contract", () => {
  it("runs CI for pull requests and deploys only trusted main pushes", async () => {
    const workflow = await source(".github/workflows/ci-cd.yml");

    expect(workflow).toContain("pull_request:");
    expect(workflow).toContain("branches: [main]");
    expect(workflow).toContain("github.event_name == 'push'");
    expect(workflow).toContain("github.ref == 'refs/heads/main'");
    expect(workflow).toContain("needs: ci");
    expect(workflow).toContain("environment: production");
    expect(workflow).toContain("cancel-in-progress: false");
    expect(workflow).toContain("contents: read");
  });

  it("pins the SSH host and deploys the exact successful commit", async () => {
    const workflow = await source(".github/workflows/ci-cd.yml");

    expect(workflow).toContain("DEPLOY_HOST_KEY");
    expect(workflow).toContain("StrictHostKeyChecking=yes");
    expect(workflow).not.toContain("StrictHostKeyChecking=no");
    expect(workflow).toContain("github.sha");
    expect(workflow).toContain("./scripts/deploy-production.sh");
    expect(workflow).not.toMatch(/password/i);
  });

  it("fails closed and preserves persistent production data", async () => {
    const script = await source("scripts/deploy-production.sh");

    expect(script).toContain("set -Eeuo pipefail");
    expect(script).toContain("flock");
    expect(script).toContain("git merge-base --is-ancestor");
    expect(script).toContain("docker compose config --quiet");
    expect(script).toContain("npm run env:check");
    expect(script).toContain("/api/health");
    expect(script).toContain("rollback");
    expect(script).not.toContain("down -v");
    expect(script).not.toContain("volume rm");
    expect(script).not.toContain("rm .env");
  });
});
```

- [ ] **Step 2: Run the contract test and verify it fails**

Run:

```powershell
npx vitest run tests/cicd.test.ts
```

Expected: FAIL with `ENOENT` for `.github/workflows/ci-cd.yml`.

- [ ] **Step 3: Commit the red test**

```powershell
git add tests/cicd.test.ts
git commit -m "test: define CI/CD security contract"
```

### Task 3: Implement the production deployment script

**Files:**
- Create: `scripts/deploy-production.sh`
- Test: `tests/cicd.test.ts`

- [ ] **Step 1: Create the fail-closed deployment script**

Create `scripts/deploy-production.sh` with these functional units:

```bash
#!/usr/bin/env bash
set -Eeuo pipefail

readonly TARGET_SHA="${1:-}"
readonly APP_DIR="${APP_DIR:-/opt/whitehat-lab}"
readonly STATE_DIR="${STATE_DIR:-/var/lib/whitehat-lab-deploy}"
readonly LOCK_FILE="${LOCK_FILE:-/var/lock/whitehat-lab-deploy.lock}"
readonly DEPLOYED_SHA_FILE="${STATE_DIR}/deployed-sha"
PREVIOUS_SHA=""
UPDATED=0

log() {
  printf '[deploy] %s\n' "$*"
}

fail() {
  printf '[deploy] ERROR: %s\n' "$*" >&2
  exit 1
}

require_command() {
  command -v "$1" >/dev/null 2>&1 || fail "required command not found: $1"
}

compose_health() {
  local service container status
  for service in app runner; do
    container="$(docker compose ps -q "$service")"
    [[ -n "$container" ]] || return 1
    status="$(docker inspect --format \
      '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' \
      "$container")"
    [[ "$status" == "healthy" ]] || return 1
  done
}

public_health_url() {
  local base_url
  base_url="$(sed -n 's/^PUBLIC_BASE_URL=//p' .env | tail -n 1)"
  base_url="${base_url%\"}"
  base_url="${base_url#\"}"
  base_url="${base_url%\'}"
  base_url="${base_url#\'}"
  [[ "$base_url" == https://* ]] || fail "PUBLIC_BASE_URL must be an HTTPS URL"
  printf '%s/api/health\n' "${base_url%/}"
}

wait_for_health() {
  local deadline health_url
  deadline=$((SECONDS + 180))
  health_url="$(public_health_url)"
  until compose_health && curl --fail --silent --show-error "$health_url" >/dev/null; do
    (( SECONDS < deadline )) || return 1
    sleep 5
  done
}

build_and_start() {
  npm run docker:build-labs
  docker compose build --pull app runner
  docker compose run --rm --no-deps app npm run env:check
  docker compose up -d --remove-orphans
  wait_for_health
}

rollback() {
  local failed_sha="$1"
  [[ "$UPDATED" -eq 1 && -n "$PREVIOUS_SHA" ]] || return 0
  log "deployment of ${failed_sha} failed; rolling back to ${PREVIOUS_SHA}"
  git checkout --detach "$PREVIOUS_SHA"
  if build_and_start; then
    printf '%s\n' "$PREVIOUS_SHA" > "$DEPLOYED_SHA_FILE"
    log "rollback succeeded"
  else
    log "rollback failed; inspect docker compose ps and docker compose logs"
  fi
}

on_error() {
  local status=$?
  trap - ERR
  rollback "$TARGET_SHA"
  exit "$status"
}

trap on_error ERR

[[ "$TARGET_SHA" =~ ^[0-9a-f]{40}$ ]] || fail "target must be a full lowercase commit SHA"
require_command curl
require_command docker
require_command flock
require_command git
require_command npm
docker compose version >/dev/null

mkdir -p "$STATE_DIR"
exec 9>"$LOCK_FILE"
flock -n 9 || fail "another production deployment is running"

cd "$APP_DIR"
[[ -f .env ]] || fail "${APP_DIR}/.env is missing"
[[ -z "$(git status --porcelain --untracked-files=no)" ]] || fail "tracked server checkout is dirty"
docker compose config --quiet

git fetch --prune origin main
git cat-file -e "${TARGET_SHA}^{commit}"
git merge-base --is-ancestor "$TARGET_SHA" origin/main ||
  fail "target commit is not reachable from origin/main"

PREVIOUS_SHA="$(git rev-parse HEAD)"
git checkout --detach "$TARGET_SHA"
UPDATED=1

docker compose config --quiet
build_and_start
printf '%s\n' "$TARGET_SHA" > "$DEPLOYED_SHA_FILE"
UPDATED=0
log "deployment succeeded: ${TARGET_SHA}"
```

- [ ] **Step 2: Check Bash syntax**

Run from Git Bash or WSL:

```bash
bash -n scripts/deploy-production.sh
```

Expected: exit 0 with no output.

- [ ] **Step 3: Run the CI/CD contract**

Run:

```powershell
npx vitest run tests/cicd.test.ts
```

Expected: workflow tests still fail because the workflow does not exist; the deployment-script contract passes.

- [ ] **Step 4: Commit**

```powershell
git add scripts/deploy-production.sh
git commit -m "feat: add safe production deployment script"
```

### Task 4: Implement the GitHub Actions workflow

**Files:**
- Create: `.github/workflows/ci-cd.yml`
- Test: `tests/cicd.test.ts`

- [ ] **Step 1: Create the least-privilege CI/CD workflow**

Create `.github/workflows/ci-cd.yml`:

```yaml
name: CI/CD

on:
  pull_request:
    branches: [main]
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read

concurrency:
  group: ci-${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: ${{ github.event_name == 'pull_request' }}

jobs:
  ci:
    runs-on: ubuntu-latest
    timeout-minutes: 30
    steps:
      - name: Check out source
        uses: actions/checkout@v4

      - name: Set up Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm

      - name: Install dependencies
        run: npm ci

      - name: Validate Prisma schema
        run: npx prisma validate
        env:
          DATABASE_URL: file:./ci.db

      - name: Lint
        run: npm run lint

      - name: Type check
        run: npm run typecheck

      - name: Test
        run: npm test

      - name: Build
        run: npm run build
        env:
          DATABASE_URL: file:./ci.db
          SESSION_SECRET: ci-session-secret-not-used-at-runtime-000000
          RUNNER_TOKEN: ci-runner-token-not-used-at-runtime-000000
          PUBLIC_BASE_URL: http://localhost:3000
          COOKIE_SECURE: "false"

      - name: Validate deployment script syntax
        run: bash -n scripts/deploy-production.sh

      - name: Validate Compose configuration
        run: docker compose config --quiet

  deploy:
    if: >-
      (github.event_name == 'push' && github.ref == 'refs/heads/main') ||
      (github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main')
    needs: ci
    runs-on: ubuntu-latest
    timeout-minutes: 30
    environment: production
    concurrency:
      group: production
      cancel-in-progress: false
    env:
      DEPLOY_HOST: ${{ secrets.DEPLOY_HOST }}
      DEPLOY_PORT: ${{ secrets.DEPLOY_PORT }}
      DEPLOY_USER: ${{ secrets.DEPLOY_USER }}
      DEPLOY_HOST_KEY: ${{ secrets.DEPLOY_HOST_KEY }}
      DEPLOY_SHA: ${{ github.sha }}
    steps:
      - name: Check out deployment client
        uses: actions/checkout@v4

      - name: Configure pinned SSH identity
        shell: bash
        env:
          DEPLOY_SSH_KEY: ${{ secrets.DEPLOY_SSH_KEY }}
        run: |
          set -Eeuo pipefail
          install -d -m 700 ~/.ssh
          printf '%s\n' "$DEPLOY_SSH_KEY" > ~/.ssh/deploy_key
          chmod 600 ~/.ssh/deploy_key
          printf '%s\n' "$DEPLOY_HOST_KEY" > ~/.ssh/known_hosts
          chmod 600 ~/.ssh/known_hosts
          if [[ "$DEPLOY_PORT" == "22" ]]; then
            ssh-keygen -F "$DEPLOY_HOST" -f ~/.ssh/known_hosts >/dev/null
          else
            ssh-keygen -F "[$DEPLOY_HOST]:$DEPLOY_PORT" -f ~/.ssh/known_hosts >/dev/null
          fi

      - name: Deploy exact tested commit
        shell: bash
        run: |
          set -Eeuo pipefail
          [[ "$DEPLOY_SHA" =~ ^[0-9a-f]{40}$ ]]
          ssh \
            -i ~/.ssh/deploy_key \
            -p "$DEPLOY_PORT" \
            -o BatchMode=yes \
            -o IdentitiesOnly=yes \
            -o StrictHostKeyChecking=yes \
            "$DEPLOY_USER@$DEPLOY_HOST" \
            "cd /opt/whitehat-lab && ./scripts/deploy-production.sh '$DEPLOY_SHA'"
```

- [ ] **Step 2: Run the workflow contract**

Run:

```powershell
npx vitest run tests/cicd.test.ts
```

Expected: all three CI/CD contract tests pass.

- [ ] **Step 3: Validate workflow structure**

Run:

```powershell
npx prettier --check .github/workflows/ci-cd.yml
```

Expected: exit 0. If `npx` asks to install Prettier, decline and visually validate indentation instead; do not add Prettier solely for this workflow.

- [ ] **Step 4: Commit**

```powershell
git add .github/workflows/ci-cd.yml tests/cicd.test.ts
git commit -m "ci: validate and deploy main to production"
```

### Task 5: Document server bootstrap and GitHub secrets

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Add the one-time production bootstrap instructions**

Add a `## GitHub Actions deployment` section to `README.md` containing:

```markdown
## GitHub Actions deployment

Pull requests run CI only. A successful push to `main` deploys that exact commit
to production through the protected `production` GitHub Environment.

One-time server preparation:

```bash
sudo install -d -o ubuntu -g ubuntu /opt/whitehat-lab
git clone https://github.com/yh11011/ctf-lab.git /opt/whitehat-lab
cd /opt/whitehat-lab
cp deploy/production.env.example .env
chmod 600 .env
sudo install -d -o ubuntu -g ubuntu /var/lib/whitehat-lab-deploy
sudo touch /var/lock/whitehat-lab-deploy.lock
sudo chown ubuntu:ubuntu /var/lock/whitehat-lab-deploy.lock
```

Fill `.env` with production values and verify `npm run env:check`. Install a
dedicated deployment public key in `/home/ubuntu/.ssh/authorized_keys`; do not
use an account password or a personal private key.

Create a GitHub Environment named `production` with:

- `DEPLOY_HOST`: production hostname or IP.
- `DEPLOY_PORT`: normally `22`.
- `DEPLOY_USER`: `ubuntu`.
- `DEPLOY_SSH_KEY`: dedicated deployment private key.
- `DEPLOY_HOST_KEY`: output from a trusted `ssh-keyscan` verification, stored as
  a complete `known_hosts` line.

The server checkout must contain no tracked local edits. Production `.env`,
SQLite data, backups and Caddy data stay on the server in ignored files or named
Docker volumes. The deployment script never deletes volumes.

Check the deployed revision with:

```bash
cat /var/lib/whitehat-lab-deploy/deployed-sha
docker compose ps
curl -fsS "$(sed -n 's/^PUBLIC_BASE_URL=//p' .env | tail -n 1)/api/health"
```
```

- [ ] **Step 2: Review the documentation against the workflow**

Confirm every secret name, server path, branch, environment name, and health
endpoint exactly matches `.github/workflows/ci-cd.yml` and
`scripts/deploy-production.sh`.

- [ ] **Step 3: Commit**

```powershell
git add README.md
git commit -m "docs: explain GitHub production deployment"
```

### Task 6: Full verification and deployment readiness handoff

**Files:**
- Verify only; no expected source changes.

- [ ] **Step 1: Run the complete application battery**

Run:

```powershell
npm run lint
npm run typecheck
npm test
$env:DATABASE_URL='file:./ci.db'
npx prisma validate
npm run build
Remove-Item Env:DATABASE_URL
```

Expected: every command exits 0. Do not claim Docker or live deployment verification from these commands.

- [ ] **Step 2: Run deployment-specific validation**

Run:

```powershell
npx vitest run tests/cicd.test.ts
docker compose config --quiet
```

Run from Git Bash or WSL:

```bash
bash -n scripts/deploy-production.sh
```

Expected: all tests pass, Compose exits 0, and Bash emits no syntax error. If
Docker or Bash is unavailable locally, report that gate as unverified and rely
on the first GitHub Actions CI run for that specific evidence.

- [ ] **Step 3: Verify repository scope**

Run:

```powershell
git status --short
git log --oneline -8
```

Expected: only the user's pre-existing untracked planning files remain; CI/CD
changes are split into focused commits.

- [ ] **Step 4: Configure external prerequisites**

In the already authenticated server session, create a dedicated deployment key
pair or install its public key, prepare `/opt/whitehat-lab`, and populate the
server `.env`. In GitHub repository settings, create the protected `production`
Environment and enter all five secrets. Never paste the SSH password into a
workflow or repository secret.

- [ ] **Step 5: Push and observe the first real deployment**

Push the committed branch to GitHub, observe CI and deploy jobs, then verify on
the server:

```bash
cat /var/lib/whitehat-lab-deploy/deployed-sha
docker compose ps
```

Expected: recorded SHA equals the successful GitHub Actions commit and `app` and
`runner` report healthy. Treat the deployment as unverified until this external
run completes successfully.
