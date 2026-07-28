# GitHub Actions CI/CD Design

## Goal

Automatically validate and deploy WhiteHat Lab whenever an authorized change is
merged or pushed to `main` in `yh11011/ctf-lab`. A failed validation or failed
production health check must be visible in GitHub Actions and must not be
reported as a successful deployment.

## Chosen approach

Use a GitHub-hosted Actions runner for CI and a dedicated SSH deployment key for
CD. The private key is stored as a GitHub Actions secret. Its public key is
installed for the `ubuntu` deployment account on the production server.

The workflow deploys the exact commit SHA that passed CI. It does not deploy an
unqualified branch tip, accept a server password, or store production secrets in
the repository.

## Workflow triggers and concurrency

- Pull requests targeting `main` run CI only.
- Pushes to `main` run CI and, after CI succeeds, deploy to production.
- Manual workflow dispatch may deploy the current `main` commit.
- Production deployments use a single concurrency group so two deployments
  cannot modify the server simultaneously.
- A newer deployment does not cancel one that is already changing production.

## CI job

The CI job runs on the Node.js version used by the application container and
uses `npm ci`. It executes:

1. Prisma client generation and schema validation.
2. Linting, if the repository exposes a working lint command.
3. Type checking with `tsc --noEmit`.
4. Vitest.
5. The production Next.js build.
6. Docker Compose configuration validation.

Docker image builds are kept out of pull-request CI unless the implementation
shows they fit within acceptable runtime. The production deployment itself
must build every image required by the Compose stack, including the vulnerable
lab image.

## Deployment boundary

The server uses a fixed directory, `/opt/whitehat-lab`, owned by the deployment
account. The production `.env`, persistent Docker volumes, Caddy state, database
and backups remain on the server and are never copied into Git.

The workflow sends only non-secret deployment metadata and commands over SSH.
The server obtains source from GitHub, checks out the exact Actions commit SHA,
and refuses to continue if the checkout is dirty or the requested commit cannot
be resolved from `origin`.

Required GitHub environment secrets:

- `DEPLOY_HOST`: production host or IP address.
- `DEPLOY_PORT`: SSH port, normally `22`.
- `DEPLOY_USER`: dedicated deployment account, initially `ubuntu`.
- `DEPLOY_SSH_KEY`: dedicated private deployment key.
- `DEPLOY_HOST_KEY`: pinned `known_hosts` entry for the production server.

`DEPLOY_HOST_KEY` is mandatory. Disabling SSH host-key checking is not allowed.
Production should be represented by a protected GitHub Environment named
`production`; optional reviewer approval can be enabled in repository settings.

## Server-side deployment

A versioned repository script performs the deployment so the workflow remains
small and the same behavior can be run during recovery:

1. Acquire a host lock to reject overlapping manual or automated deployments.
2. Verify Docker, Docker Compose, Git, disk space and the production `.env`.
3. Record the currently deployed commit as the rollback candidate.
4. Fetch `origin` and check out the requested immutable commit SHA.
5. Run the production environment validator.
6. Build the lab image and the Compose services.
7. Start or update services with Docker Compose without deleting named volumes.
8. Wait for Compose health checks and request the public `/api/health` endpoint.
9. Record the successfully deployed commit locally.

The script never runs `docker compose down -v`, deletes persistent data, or
rewrites the production `.env`.

## Failure and rollback behavior

Failures before services are updated leave the running version unchanged.

If service update or health verification fails, the script returns to the
previous recorded commit, rebuilds that version, starts it, and verifies health.
The workflow remains failed even when rollback succeeds, and its log states
whether production recovered. If rollback also fails, the workflow reports the
incident clearly and leaves containers and logs available for diagnosis.

Database persistence uses the existing named volume. Because `prisma db push`
runs at application startup, schema changes are assumed to be backward
compatible. A future destructive or non-backward-compatible migration requires
a separate migration and backup design and is outside this change.

## Security controls

- Use a dedicated deployment key, not a personal login password or personal SSH
  key.
- Pin the server host key.
- Restrict workflow permissions to read repository contents.
- Deploy only from trusted `main` events; pull requests never receive production
  secrets.
- Quote and validate the commit SHA before it reaches the remote script.
- Keep `.env`, SSH material, database files and backups out of workflow logs and
  artifacts.
- Do not grant the workflow arbitrary secret interpolation into remote shell
  commands.

The deployment account necessarily controls this Docker Compose application.
Where practical, its SSH key should be restricted to the deployment command
after the initial installation has been verified.

## Verification and acceptance

Implementation is complete when:

- A pull request runs CI and cannot trigger deployment.
- A push to `main` deploys the exact successful commit.
- A deliberately failing test blocks deployment.
- A bad production health result makes the workflow fail and attempts rollback.
- Concurrent production deployments cannot overlap.
- SSH host-key mismatch stops deployment.
- Existing named volumes and the production `.env` survive an update.
- The deployed `/api/health` endpoint responds successfully.

Live deployment verification requires the dedicated public key to be installed
on the server and the GitHub environment secrets to be configured. Until those
external prerequisites exist, only repository-level workflow and script tests
can be claimed as verified.
