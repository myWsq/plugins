// Shipped at the marketplace root. No package installation or network access required.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, relative } from "node:path";
import { parseArgs } from "node:util";

const root = import.meta.dirname;
const marker = ".generated-by-plugins-builder";
const json = (path) => JSON.parse(readFileSync(path, "utf8"));
const agy = (...args) => execFileSync("agy", args, { encoding: "utf8", stdio: ["ignore", "inherit", "inherit"] });
const list = () => JSON.parse(execFileSync("agy", ["plugin", "list", "--json"], { encoding: "utf8" })) ?? [];

// `agy plugin install` copies a bundle into agy's own plugin directory, replaces an existing
// plugin of the same name, and keeps no record of the source. This installer therefore keeps its
// own record of each copy it made, next to the bootstrap checkout, and replaces only a copy that
// still matches it.
const dataHome = isAbsolute(process.env.XDG_DATA_HOME || "") ? process.env.XDG_DATA_HOME : join(homedir(), ".local/share");
const recordPath = join(dataHome, "mywsq", "agy-plugins.json");

// Relative paths and contents only: agy's copy is not required to keep file modes.
function digest(path) {
  const hash = createHash("sha256");
  const visit = (directory) => {
    for (const name of readdirSync(directory).sort()) {
      const entry = join(directory, name);
      const stat = lstatSync(entry);
      const key = relative(path, entry);
      if (stat.isDirectory()) {
        hash.update(`directory\0${key}\0`);
        visit(entry);
      } else if (stat.isFile()) {
        hash.update(`file\0${key}\0`).update(readFileSync(entry)).update("\0");
      } else {
        throw new Error(`Unexpected entry ${key}`);
      }
    }
  };
  try {
    visit(path);
  } catch {
    return null;
  }
  return hash.digest("hex");
}

function readRecord() {
  const file = lstatSync(recordPath, { throwIfNoEntry: false });
  if (!file) return {};
  const value = file.isFile() ? json(recordPath) : null;
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`Refusing to use ${recordPath}: not a JSON object file`);
  return value;
}

function writeRecord(record) {
  mkdirSync(dirname(recordPath), { recursive: true });
  const temp = `${recordPath}.${process.pid}.tmp`;
  try {
    writeFileSync(temp, `${JSON.stringify(record, null, 2)}\n`, { flag: "wx", mode: 0o600 });
    renameSync(temp, recordPath);
  } finally {
    rmSync(temp, { force: true });
  }
}

function install() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { help: { type: "boolean", short: "h" } } });
  if (values.help) return console.log("Usage: node install-agy.mjs [plugin ...] (default: all plugins)");
  const { marketplace } = json(join(root, marker));
  const index = json(join(root, ".claude-plugin/marketplace.json"));
  const available = new Map();
  for (const { name, version } of index.plugins) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) throw new Error(`Invalid plugin name: ${name}`);
    const source = join(root, "agy", name);
    if (!existsSync(source)) continue; // External plugins without skills have no agy bundle.
    const manifest = json(join(source, ".antigravity-plugin/plugin.json"));
    if (manifest.name !== name || manifest.version !== version) throw new Error(`Invalid plugin manifest: ${name}`);
    available.set(name, source);
  }
  const names = new Set(positionals.length ? positionals : available.keys());
  for (const name of names) if (!available.has(name)) throw new Error(`Unknown plugin ${name}. Choose: ${[...available.keys()].join(", ")}`);

  // Decide every replacement before installing anything.
  const record = readRecord();
  const installed = list();
  for (const name of names) {
    for (const plugin of installed.filter((item) => item.name === name)) {
      if (plugin.enabled === false) {
        throw new Error(`Not replacing disabled plugin ${name}. Review agy plugin list; enable it with agy plugin enable ${name} or remove it with agy plugin uninstall ${name} first.`);
      }
      const entry = record[name];
      const managed = entry?.marketplace === marketplace && typeof plugin.path === "string"
        && entry.path === plugin.path && digest(plugin.path) === entry.digest;
      if (!managed) {
        throw new Error(`Not replacing plugin ${name}: nothing shows this installer put ${plugin.path} there from ${marketplace}, or it changed since. Inspect that directory and agy plugin list; remove it with agy plugin uninstall ${name} if it can go.`);
      }
    }
  }

  for (const name of names) {
    agy("plugin", "install", available.get(name));
    const copy = list().find((item) => item.name === name);
    const sum = typeof copy?.path === "string" ? digest(copy.path) : null;
    if (!sum) throw new Error(`agy did not report an installed copy of ${name}`);
    record[name] = { marketplace, path: copy.path, digest: sum };
    writeRecord(record);
  }
  agy("plugin", "list");
  console.log("The dev and memory plugins run hook scripts whenever they are enabled; agy plugin disable <name> turns one off.");
}

try {
  install();
} catch (error) {
  console.error(`agy installation failed: ${error.message}`);
  process.exitCode = 1;
}
