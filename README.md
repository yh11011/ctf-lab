# WhiteHat Lab

繁體中文 Web CTF 入門平台。V2 包含 18 課、36 題、學習地圖、基本帳號系統、SQLite 進度紀錄，以及每位使用者獨立的短期 Docker 靶場。

目前開發進度請看 [PROGRESS.md](./PROGRESS.md)。

## V2 features

- `/map` 學習地圖：顯示完成度、下一個建議題目、Web Foundations 與真實 Web 鏈。
- `/tracks/web-v2`：8 課 16 題真實 Web 鏈，涵蓋 JWT、CSRF、SSRF mock、GraphQL、API 越權、檔案處理、SSTI 與綜合攻擊鏈。
- `/review`：依已完成題目彙整觀念覆蓋與解後回顧。
- 提示開啟紀錄：提示不扣分，但會保存到 `HintView`，之後可延伸成學習分析。
- `/admin`：管理員查看使用者、執行中的靶場與最近提交，並可停止異常靶場。

## Local development

```bash
cp .env.example .env
npm install
npm run db:push
npm run docker:build-labs
npm run runner
npm run dev
```

本機只跑 Next.js 時可以瀏覽課程與帳號功能；靶場啟動需要先 build lab image 並啟動 runner。

## Docker deployment

```bash
cp deploy/production.env.example .env
openssl rand -hex 32
openssl rand -hex 32
# put the generated values into SESSION_SECRET and RUNNER_TOKEN
npm run env:check
npm run docker:build-labs
docker compose up --build
```

公開部署前請在 `.env` 設定：

```bash
SITE_HOST=ctf.example.com
PUBLIC_BASE_URL=https://ctf.example.com
COOKIE_SECURE=true
SESSION_SECRET=<long-random-secret>
RUNNER_TOKEN=<long-random-token>
CADDY_HTTP_PORT=80
CADDY_HTTPS_PORT=443
APP_BIND=127.0.0.1
APP_PORT=13000
RUNNER_BIND=127.0.0.1
RUNNER_PORT_BIND=14100
```

If ports 80 or 443 are already used during staging, set `CADDY_HTTP_PORT=8080` and `CADDY_HTTPS_PORT=8443` for the test run.
When Nginx is the public reverse proxy, use `APP_PORT` and `RUNNER_PORT_BIND` as local-only upstreams.

`npm run env:check` 會拒絕短 token、placeholder token、production 下的非 HTTPS URL，以及 production 下未啟用 Secure cookie 的設定。

## CI/CD (GitHub Actions)

`.github/workflows/ci.yml` 會在所有指向 `main` 的 Pull Request 與 `main` 推送時執行測試、production build 和 Docker image build。當 `main` 的一次推送（包含合併與直接推送）通過 CI 後，`.github/workflows/deploy.yml` 才會以 SSH 發佈該 commit 到 Docker 主機；沒有可繞過 CI 的手動部署觸發。

首次啟用部署前，在 GitHub repository 的 `Settings > Environments > production` 建立 production environment，並設定以下 Secrets：

- `DEPLOY_HOST`：部署主機的主機名稱或 IP。
- `DEPLOY_PORT`：SSH port，省略時為 `22`。
- `DEPLOY_USER`：可執行 Docker 的部署帳號。
- `DEPLOY_PATH`：主機上的絕對部署目錄，例如 `/srv/whitehat-lab`。
- `DEPLOY_SSH_PRIVATE_KEY`：該部署帳號的 SSH private key。
- `DEPLOY_SSH_KNOWN_HOSTS`：主機的 known_hosts 項目，可由部署端執行 `ssh-keyscan -H <host>` 取得並人工確認指紋。

部署主機還要先完成一次初始化：建立 `DEPLOY_PATH/shared/.env`，內容以 `deploy/production.env.example` 為基礎填入正式值；安裝 Docker Compose plugin；並讓 `DEPLOY_USER` 有 Docker 權限。工作流會把每個 commit 解壓為獨立 release，但資料庫使用固定的 Docker volume，因此版本更新不會覆蓋 SQLite 資料。

## Operations

Health check:

```bash
curl -fsS https://ctf.example.com/api/health
```

Backup SQLite database:

```bash
docker compose exec app sh scripts/backup-db.sh
```

The app image includes `sqlite3`, so backups use SQLite's online `.backup` API. If you run the script on a host without `sqlite3`, it falls back to file copy and prints a warning; stop the app first before relying on that fallback.

Restore SQLite database:

```bash
docker compose stop app
docker compose run --rm app sh scripts/restore-db.sh /backups/whitehat-YYYYMMDDTHHMMSSZ.db.gz
docker compose up -d
```

Upgrade:

```bash
npm run docker:build-labs
docker compose up --build -d
docker compose exec app npm run env:check
curl -fsS https://ctf.example.com/api/health
```

Admin:

- 第一個註冊的帳號會自動成為 `admin`。
- 既有資料庫可用 `npm run admin:promote -- <username>` 提升管理員。
- 管理員入口是 `/admin`。

## Security model

- 主站容器不掛載 Docker socket。
- runner 容器只在 internal network 對主站可見，透過 bearer token 接收啟停請求。
- 每個題目 instance 使用獨立容器、TTL、CPU/memory/pids 限制、read-only rootfs、drop capabilities 與 no-new-privileges。
- 靶場 network 設為 internal，題目容器預設不能對外連線。
- 題目是故意脆弱環境，只能在本站靶場或授權環境中使用。
