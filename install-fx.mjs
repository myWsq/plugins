// Shipped at the marketplace root. No package installation or network access required.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";
import { isDeepStrictEqual, parseArgs } from "node:util";

const root = import.meta.dirname;
const home = resolve(process.env.FX_HOME || join(homedir(), ".fx"));
const marker = ".generated-by-plugins-builder";
const json = (path) => JSON.parse(readFileSync(path, "utf8"));
const fx = (...args) => execFileSync("fx", args, { encoding: "utf8", stdio: ["ignore", "inherit", "inherit"] });
const list = () => JSON.parse(execFileSync("fx", ["mod", "list", "--json"], { encoding: "utf8" })).mods;

function managedSource({ source, name }, marketplace) {
  if (!source || !isAbsolute(source) || basename(source) !== name) return false;
  const parent = dirname(source);
  const file = join(dirname(parent), marker);
  return ["plugins", "fx"].includes(basename(parent)) && existsSync(file) && json(file).marketplace === marketplace;
}

// fx update cannot change a mod's source. Keep a recovery copy until the new
// install succeeds: a pull may already have removed the old source's mod.json.
function migrate(old, source) {
  const backup = mkdtempSync(join(home, `backup-${old.name}-`));
  cpSync(realpathSync(old.path), backup, {
    recursive: true, filter: (path) => basename(path) !== ".fx-mod-source.json"
  });
  fx("mod", "remove", old.name);
  try {
    fx("mod", "add", source, "--yes");
  } catch (error) {
    console.error(`Migration failed. Restoring ${old.name} from ${backup}.`);
    fx("mod", "add", backup, "--yes");
    throw error;
  }
  rmSync(backup, { recursive: true });
}

function prepareHooks(names) {
  const path = join(home, "hooks.json");
  const examples = names.flatMap((name) => Object.entries(json(join(root, "fx", name, "hooks/fx.json")).hooks));
  const file = lstatSync(path, { throwIfNoEntry: false });
  if (file && !file.isFile()) throw new Error(`Refusing to replace ${path}`);
  const original = file ? readFileSync(path, "utf8") : null;
  const config = file ? JSON.parse(original) : {};
  const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  if (!isObject(config) || ("hooks" in config && !isObject(config.hooks))) {
    throw new Error(`Invalid hook configuration: ${path}`);
  }
  config.hooks ??= {};
  let changed = false;
  for (const [event, groups] of examples) {
    if (!(event in config.hooks)) config.hooks[event] = [];
    const current = config.hooks[event];
    if (!Array.isArray(current)) throw new Error(`Expected an array for ${event} in ${path}`);
    for (const group of groups) {
      if (current.some((item) => isDeepStrictEqual(item, group))) continue;
      current.push(group);
      changed = true;
    }
  }
  return () => {
    if (changed) {
      const temp = mkdtempSync(join(home, "install-hooks-"));
      try {
        const next = join(temp, "hooks.json");
        writeFileSync(next, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });
        const latest = lstatSync(path, { throwIfNoEntry: false });
        if (latest ? !latest.isFile() || readFileSync(path, "utf8") !== original : file) {
          throw new Error(`Hook configuration changed during installation. Review ${path} and rerun.`);
        }
        renameSync(next, path);
      } finally {
        rmSync(temp, { recursive: true });
      }
    }
    fx("config", "set", "experimental.hooks", "true");
    console.log("Review with fx hook list. If pending, run fx hook trust yourself in the intended workspace.");
  };
}

function install() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: {
    "no-hooks": { type: "boolean" }, help: { type: "boolean", short: "h" }
  } });
  if (values.help) return console.log("Usage: node install-fx.mjs [--no-hooks] [mod ...] (default: all mods and dev/memory hooks)");
  const { marketplace } = json(join(root, marker));
  const index = json(join(root, ".claude-plugin/marketplace.json"));
  const available = new Map();
  for (const { name, version } of index.plugins) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) throw new Error(`Invalid mod name: ${name}`);
    const source = join(root, "fx", name);
    if (!existsSync(source)) continue; // External plugins without skills have no fx bundle.
    const mod = json(join(source, "mod.json"));
    if (mod.name !== name || mod.version !== version) throw new Error(`Invalid mod manifest: ${name}`);
    available.set(name, source);
  }
  const names = new Set(positionals.length ? positionals : available.keys());
  for (const name of names) if (!available.has(name)) throw new Error(`Unknown mod ${name}. Choose: ${[...available.keys()].join(", ")}`);
  fx("config", "set", "experimental.mods", "true");
  const installed = new Map(list().map((mod) => [mod.name, mod]));
  for (const name of names) {
    const old = installed.get(name);
    if (old && (!old.on || old.error || !managedSource(old, marketplace))) {
      throw new Error(`Not replacing disabled, broken or unrelated mod ${name}. Review fx mod show ${name} first.`);
    }
  }
  // Never import hooks from an arbitrary external mod.
  const selected = ["dev", "memory"].filter((name) => names.has(name));
  const hooks = selected.length && !values["no-hooks"] ? prepareHooks(selected) : null;
  for (const name of names) {
    const source = available.get(name);
    const old = installed.get(name);
    if (!old) fx("mod", "add", source, "--yes");
    else if (old.source === source) fx("mod", "update", name, "--yes");
    else migrate(old, source);
  }
  hooks?.();
  fx("mod", "list");
}

try {
  install();
} catch (error) {
  console.error(`fx installation failed: ${error.message}`);
  process.exitCode = 1;
}
