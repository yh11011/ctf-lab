const insecure = new Set([
  "change-this-before-public-use",
  "dev-runner-token",
  "replace-with-a-long-random-secret",
  "replace-with-a-long-random-secret-at-least-32-chars",
  "replace-with-a-long-random-runner-token",
  "dev-secret"
]);

const issues = [];
const required = ["DATABASE_URL", "PUBLIC_BASE_URL", "SESSION_SECRET", "RUNNER_TOKEN"];
for (const key of required) {
  if (!process.env[key]) issues.push(`${key} is required`);
}

if ((process.env.SESSION_SECRET ?? "").length < 32) issues.push("SESSION_SECRET must be at least 32 characters");
if ((process.env.RUNNER_TOKEN ?? "").length < 32) issues.push("RUNNER_TOKEN must be at least 32 characters");
if (insecure.has(process.env.SESSION_SECRET)) issues.push("SESSION_SECRET uses an insecure default");
if (insecure.has(process.env.RUNNER_TOKEN)) issues.push("RUNNER_TOKEN uses an insecure default");

if (process.env.NODE_ENV === "production") {
  if (process.env.COOKIE_SECURE !== "true") issues.push("COOKIE_SECURE must be true in production");
  if (!String(process.env.PUBLIC_BASE_URL ?? "").startsWith("https://")) {
    issues.push("PUBLIC_BASE_URL must use https in production");
  }
}

if (issues.length) {
  console.error("Unsafe configuration:");
  for (const issue of issues) console.error(`- ${issue}`);
  process.exit(1);
}

console.log("environment ok");
