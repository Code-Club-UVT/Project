#!/usr/bin/env node
// Creates the local settings (all gitignored) from the same templates the server uses (<project>/deploy/templates):
// .env (with the database passwords) and config/*.json. No dependencies: only Node's own modules.
//
//   node init.mjs            first time (asks for the SMTP username and password)
//   node init.mjs --smtp     later: changes only the SMTP settings (config/email-api.json)
//   node init.mjs --force    new config and passwords (then also run: ctl.sh reset)
//
// Settings can also come from the environment, so nothing is asked:
//   SMTP_USERNAME, SMTP_PASSWORD, SMTP_HOST, SMTP_PORT, ADMIN_EMAIL, LOCAL_HTTP_PORT, LOCAL_PG_PORT
// A .env from before this layout keeps its passwords, keys and SMTP settings, so the local database keeps working.
import { generateKeyPairSync, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, "..");
const templates = join(repo, "core", "deploy", "templates");
const envPath = join(here, ".env");
const args = new Set(process.argv.slice(2));
const services = ["identity-api", "core-api", "email-api", "gateway"];

const pgNames = ["ADMIN", "IDENTITY", "CORE", "EMAIL", "GATEWAY"];
const rand = () => randomBytes(24).toString("hex");
const configPath = (name) => join(here, "config", `${name}.json`);
const writeJson = (name, value) => writeFileSync(configPath(name), `${JSON.stringify(value, null, 2)}\n`);

function ask(question, { secret = false, fallback = "" } = {}) {
  if (!process.stdin.isTTY) return Promise.resolve(fallback);
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (secret) {
      // Show the question but not what is typed.
      rl._writeToOutput = (text) => {
        if (text.includes(question)) process.stdout.write(text);
      };
    }
    rl.question(question, (answer) => {
      rl.close();
      if (secret) process.stdout.write("\n");
      resolve(answer.trim() || fallback);
    });
  });
}

async function smtpSettings(old = {}) {
  const username =
    process.env.SMTP_USERNAME || old.SMTP_USERNAME || (await ask("SMTP username (empty = only log emails): "));
  let password = process.env.SMTP_PASSWORD || (old.SMTP_ENABLED === "true" ? old.SMTP_PASSWORD : "");
  if (!password && username) {
    password = await ask("SMTP password (app password; empty = only log emails): ", { secret: true });
  }
  return {
    Enabled: Boolean(username && password),
    Host: process.env.SMTP_HOST || old.SMTP_HOST || "smtp.gmail.com",
    Port: Number(process.env.SMTP_PORT || old.SMTP_PORT || 587),
    Username: username,
    Password: password || "CHANGE-ME-smtp-password",
    FromAddress: old.SMTP_FROM || username,
    FromName: "CodeClub UVT (local)",
  };
}

/** KEY=value lines of an existing .env. */
function readEnv() {
  if (!existsSync(envPath)) return {};
  const pairs = readFileSync(envPath, "utf8")
    .split(/\r?\n/)
    .map((line) => /^([A-Z0-9_]+)=(.*)$/.exec(line))
    .filter(Boolean);
  return Object.fromEntries(pairs.map((m) => [m[1], m[2]]));
}

/** A password from before they were in .env (secrets/, or a new one). */
function pgPassword(name, old) {
  const file = join(here, "secrets", `pg_${name.toLowerCase()}_password`);
  return old[`PG_${name}_PASSWORD`] || (existsSync(file) ? readFileSync(file, "utf8").trim() : rand());
}

/** Adds the passwords an existing .env does not have yet. */
function addPasswordsToEnv() {
  const old = readEnv();
  const missing = pgNames.filter((name) => !old[`PG_${name}_PASSWORD`]);
  if (!existsSync(envPath) || missing.length === 0) return;
  const lines = missing.map((name) => `PG_${name}_PASSWORD=${pgPassword(name, old)}`);
  writeFileSync(envPath, `${readFileSync(envPath, "utf8").replace(/\n?$/, "\n")}${lines.join("\n")}\n`);
  console.log(`Added ${missing.length} database passwords to .env.`);
}

/** Creates the missing configs of the projects other than core from their templates. */
function createProjectConfigs(port) {
  mkdirSync(join(here, "config"), { recursive: true });
  for (const project of readdirSync(repo).filter((p) => p !== "core")) {
    const dir = join(repo, project, "deploy", "templates");
    if (!existsSync(dir)) continue;
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
      const target = join(here, "config", file);
      if (existsSync(target)) continue;
      const text = readFileSync(join(dir, file), "utf8")
        .replaceAll("@ENV_NAME@", "local")
        .replaceAll("@PUBLIC_URL@", `http://localhost:${port}`)
        .replaceAll("@PUBLIC_PATH@", "");
      writeFileSync(target, text);
      const left = text.match(/@[A-Z_]+@/g);
      console.log(`Created config/${file}${left ? ` - fill in ${left.join(", ")}` : ""}`);
    }
  }
}

/** A template with its @TOKENS@ replaced by JSON-escaped values. */
function render(name, values) {
  let text = readFileSync(join(templates, `${name}.json`), "utf8").replace("@SMTP_ENABLED@", "false");
  for (const [key, value] of Object.entries(values)) {
    text = text.replaceAll(`@${key}@`, () => JSON.stringify(value).slice(1, -1));
  }
  return JSON.parse(text);
}

if (args.has("--smtp")) {
  if (!existsSync(configPath("email-api"))) {
    console.error("There is no config yet: run `node init.mjs` first.");
    process.exit(1);
  }
  const email = JSON.parse(readFileSync(configPath("email-api"), "utf8"));
  email.Smtp = { ...email.Smtp, ...(await smtpSettings()) };
  writeJson("email-api", email);
  console.log(`SMTP ${email.Smtp.Enabled ? "on" : "off"}. Apply it with: ./ctl.sh recreate email-api`);
  process.exit(0);
}

if (existsSync(configPath("identity-api")) && !args.has("--force")) {
  addPasswordsToEnv();
  createProjectConfigs(readEnv().LOCAL_HTTP_PORT || "8080");
  console.log("config/ already exists: left alone (use --smtp to change the SMTP settings, --force to replace it).");
  process.exit(0);
}

const old = readEnv();
const port = process.env.LOCAL_HTTP_PORT || old.LOCAL_HTTP_PORT || "8080";
// --force makes new passwords too (then the database is reset).
const passwords = pgNames.map((name) => [name, args.has("--force") ? rand() : pgPassword(name, old)]);
const smtp = await smtpSettings(old);
const pem = generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey.export({ type: "pkcs8", format: "pem" });

const values = {
  PUBLIC_URL: `http://localhost:${port}`,
  PUBLIC_PATH: "",
  JWT_PEM: pem,
  KEY_GATEWAY_IDENTITY: old.KEY_GATEWAY_IDENTITY || rand() + rand(),
  KEY_IDENTITY_CORE: old.KEY_IDENTITY_CORE || rand() + rand(),
  KEY_IDENTITY_EMAIL: old.KEY_IDENTITY_EMAIL || rand() + rand(),
  ADMIN_EMAIL: process.env.ADMIN_EMAIL || old.ADMIN_EMAIL || "admin@example.com",
  ADMIN_PW: old.ADMIN_PASSWORD || rand(),
  SMTP_USERNAME: smtp.Username,
  SMTP_PW: smtp.Password,
};

const configs = Object.fromEntries(services.map((name) => [name, render(name, values)]));
// Local differences: plain HTTP, the Vite dev server as a second origin, and the SMTP account asked for above.
configs["identity-api"].RefreshToken.CookieSecure = false;
configs.gateway.Cors.AllowedOrigins.push("http://localhost:5173");
configs["email-api"].Smtp = smtp;

mkdirSync(join(here, "config"), { recursive: true });
for (const name of services) writeJson(name, configs[name]);
writeFileSync(
  envPath,
  [
    "# What compose needs, and the database passwords. Other settings are in config/*.json.",
    "ENV_NAME=local",
    "ASPNETCORE_ENVIRONMENT=Development",
    "REGISTRY=uvt-local",
    "HARNESS_BASE_PATH=/",
    "HARNESS_API_MODE=open",
    `LOCAL_HTTP_PORT=${port}`,
    `LOCAL_PG_PORT=${process.env.LOCAL_PG_PORT || old.LOCAL_PG_PORT || "5432"}`,
    ...passwords.map(([name, value]) => `PG_${name}_PASSWORD=${value}`),
    "",
  ].join("\n"),
);

createProjectConfigs(port);
console.log("Created .env and config/.");
console.log("The admin login (username admin) and its password are in config/identity-api.json (Seed.Admin).");
if (!smtp.Enabled) console.log("SMTP is off: emails are only logged. Run `node init.mjs --smtp` to send real email.");
console.log("Next: ./ctl.sh up");
