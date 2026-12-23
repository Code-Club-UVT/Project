// The config-* verbs of ctl.sh for the local stack (node, because a PC may have no jq).
import { copyFileSync, existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, "..");
const PLACEHOLDER = /@[A-Z_]+@/;

const die = (message) => {
  console.error(`error: ${message}`);
  process.exit(1);
};

/** Every template of every project, core first. */
function templates() {
  const projects = readdirSync(repo).filter((p) => existsSync(join(repo, p, "deploy", "compose.yml")));
  projects.sort((a, b) => (a === "core" ? -1 : b === "core" ? 1 : a.localeCompare(b)));
  return projects.flatMap((project) => {
    const dir = join(repo, project, "deploy", "templates");
    if (!existsSync(dir)) return [];
    return readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .map((f) => ({ project, service: f.slice(0, -5), path: join(dir, f) }));
  });
}

const templateText = (t) => readFileSync(t.path, "utf8").replace(/: *@SMTP_ENABLED@/, ": false");
const configPath = (service) => join(here, "config", `${service}.json`);

/** Paths of every setting, as Section.Key. */
function paths(value, prefix = []) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return [prefix.join(".")];
  return Object.entries(value).flatMap(([key, child]) => paths(child, [...prefix, key]));
}

function problem(t) {
  if (!existsSync(configPath(t.service))) return ["missing", "missing file"];
  const text = readFileSync(configPath(t.service), "utf8");
  let config;
  try {
    config = JSON.parse(text);
  } catch {
    return ["incomplete", "not valid JSON"];
  }
  if (PLACEHOLDER.test(text)) return ["incomplete", "has unfilled @PLACEHOLDERS@"];
  const have = new Set(paths(config));
  const missing = paths(JSON.parse(templateText(t))).filter((p) => !have.has(p));
  return missing.length ? ["incomplete", missing.map((p) => `missing ${p}`).join(";")] : ["ok", ""];
}

const [verb, service] = process.argv.slice(2);
if (verb === "list") {
  for (const t of templates()) console.log([t.project, t.service, ...problem(t)].join("|"));
  process.exit(0);
}

const t = templates().find((x) => x.service === service) ?? die(`no project has a config for '${service}'`);
if (verb === "template") {
  process.stdout.write(templateText(t));
} else if (verb === "show") {
  if (!existsSync(configPath(service))) die(`${service} has no config file yet`);
  process.stdout.write(readFileSync(configPath(service), "utf8"));
} else if (verb === "write") {
  const text = readFileSync(0, "utf8");
  try {
    JSON.parse(text);
  } catch {
    die("the new content is not valid JSON, nothing was changed");
  }
  if (PLACEHOLDER.test(text)) die("the new content still has a placeholder value, nothing was changed");
  const path = configPath(service);
  if (existsSync(path)) copyFileSync(path, `${path}.bak-${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}`);
  writeFileSync(`${path}.new`, text);
  renameSync(`${path}.new`, path);
  console.log(`written: config/${service}.json`);
} else {
  die(`unknown verb '${verb}'`);
}
