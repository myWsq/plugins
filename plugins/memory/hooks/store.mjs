import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, writeFileSync
} from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";

const root = join(homedir(), ".local/share/agent-memory");
const idPattern = /^[a-z0-9][a-z0-9_-]{0,119}$/;
const digest = (text) => createHash("sha256").update(text).digest("hex");
const stat = (path) => lstatSync(path, { throwIfNoEntry: false });
const indexName = "MEMORY.md";

// Never inherit the calling project's index, worktree, hooks or author credentials.
function git(cwd, ...args) {
  return execFileSync("git", ["-c", "core.hooksPath=/dev/null", "-c", "user.name=Agent Memory",
    "-c", "user.email=memory@localhost", "-c", "commit.gpgSign=false", ...args], {
    cwd, timeout: 4000, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
    env: { PATH: process.env.PATH, HOME: homedir(), LC_ALL: "C", GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" }
  }).trimEnd();
}

export function projectKey(cwd) {
  let identity;
  try {
    // Git before 2.31 lacks --path-format and answers relative to the physical directory.
    identity = realpathSync(resolve(realpathSync(cwd), git(cwd, "rev-parse", "--git-common-dir")));
  } catch (error) {
    if (!error.stderr?.includes("not a git repository")) throw new Error("Cannot identify the project");
    identity = realpathSync(cwd);
  }
  const name = basename(basename(identity) === ".git" ? dirname(identity) : identity);
  const slug = name.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").slice(0, 48) || "project";
  return `${slug}-${digest(identity).slice(0, 16)}`;
}

function directory(path, create) {
  if (create) mkdirSync(path, { recursive: true, mode: 0o700 });
  const entry = stat(path);
  if (entry && !entry.isDirectory()) throw new Error("Expected a real memory directory");
  return Boolean(entry);
}

function scopeDir(scope, cwd, create = false) {
  if (!["global", "project"].includes(scope)) throw new Error("Use project or global scope");
  const parts = scope === "global" ? ["global"] : ["projects", projectKey(cwd)];
  let dir = root;
  directory(root, create);
  for (const part of parts) {
    dir = join(dir, part);
    directory(dir, create);
  }
  return dir;
}

function read(path) {
  const file = stat(path);
  if (!file) return null;
  if (!file.isFile() || file.size > 4 * 1024 * 1024) throw new Error("Invalid or oversized memory file");
  return readFileSync(path, "utf8");
}

function replace(path, text) {
  const tmp = `${path}.${randomUUID()}.tmp`;
  try {
    writeFileSync(tmp, text, { flag: "wx", mode: 0o600 });
    renameSync(tmp, path);
  } finally {
    rmSync(tmp, { force: true });
  }
}

function topic(dir, id) {
  if (typeof id !== "string" || id === "memory" || !idPattern.test(id)) throw new Error("Invalid topic id");
  const text = read(join(dir, `${id}.md`));
  if (text === null) return null;
  const header = /^---\r?\n([\s\S]*?)^---\r?$/m.exec(text)?.[1] ?? "";
  const value = (key) => {
    const raw = new RegExp(`^${key}: *(.*)$`, "m").exec(header)?.[1]?.trim();
    if (raw?.startsWith('"')) {
      try { return String(JSON.parse(raw)); } catch { /* Hand-edited plain text. */ }
    }
    return raw;
  };
  return { id, description: value("description") || id, modified: value("modified"), revision: digest(text), text };
}

function list(dir) {
  if (!stat(dir)) return [];
  return readdirSync(dir).filter((file) => file.endsWith(".md") && file !== indexName).map((file) => {
    const { text, ...entry } = topic(dir, file.slice(0, -3));
    return entry;
  }).sort((a, b) => (b.modified || "").localeCompare(a.modified || "") || a.id.localeCompare(b.id));
}

function renderIndex(entries) {
  let text = "";
  for (const { id, description } of entries.slice(0, 199)) {
    const line = `- [${id}](${id}.md) — ${description.replace(/\s+/g, " ").slice(0, 240)}\n`;
    if (Buffer.byteLength(text + line) > 24000) break;
    text += line;
  }
  if (entries.length > text.split("\n").length - 1) text += "More topics available via list.\n";
  return text;
}

// Session startup reads only indexes. A smaller prompt budget is separate from the disk limit.
export function recall(cwd) {
  return Object.fromEntries(["global", "project"].map((scope) => {
    const text = read(join(scopeDir(scope, cwd), indexName)) || "";
    const cut = text.length > 3500 ? `${text.slice(0, 3500).split("\n").slice(0, -1).join("\n")}\nMore topics via list.` : text;
    return [scope, cut];
  }));
}

function renderTopic(req, agent, session) {
  const { type, description, body } = req;
  if (!["user", "feedback", "project", "reference"].includes(type)) throw new Error("Invalid memory type");
  if (typeof description !== "string" || !description.trim() || description.length > 240 || /[\r\n]/.test(description)
      || typeof body !== "string" || !body.trim() || Buffer.byteLength(body) > 256 * 1024) {
    throw new Error("Expected a short one-line description and a nonempty body");
  }
  const fields = { name: req.id, description, type, agent, session, modified: new Date().toISOString() };
  const header = Object.entries(fields).map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join("\n");
  return `---\n${header}\n---\n\n${body.trim()}\n`;
}

async function locked(fn) {
  directory(root, true);
  const lock = join(root, ".write-lock");
  for (let attempt = 0; ; attempt++) {
    try { mkdirSync(lock, { mode: 0o700 }); break; } catch (error) {
      if (error.code !== "EEXIST" || attempt >= 100) throw new Error("Memory store locked or unavailable");
      await wait(40);
    }
  }
  try { return fn(); } finally { rmSync(lock, { recursive: true }); }
}

function history(...args) {
  try { return git(root, ...args); } catch { throw new Error("Local memory Git operation failed; inspect the store before retrying"); }
}

function save(dir, req, agent, session) {
  const { op, id } = req;
  const old = op === "refresh" ? null : topic(dir, id);
  if (op !== "refresh" && (old ? req.revision !== old.revision : op !== "put" || req.revision !== null)) {
    throw new Error("Missing or stale revision; read the current topic before writing");
  }
  const text = op === "put" ? renderTopic(req, agent, session) : null;
  const index = join(dir, indexName);
  const before = read(index);
  const entries = list(dir).filter((entry) => op === "refresh" || entry.id !== id);
  if (text) entries.unshift({ id, description: req.description });
  const after = renderIndex(entries);
  const path = op === "refresh" ? null : join(dir, `${id}.md`);
  const files = [path, before !== after ? index : null].filter(Boolean).map((file) => relative(root, file));
  if (!files.length) return { changed: false };
  if (!directory(join(root, ".git"), false)) history("init", "-q");
  if (realpathSync(history("rev-parse", "--show-toplevel")) !== realpathSync(root)) throw new Error("Invalid memory repository");
  if (path && history("status", "--porcelain", "--", relative(root, path))) {
    throw new Error("Commit manual topic edits in the memory repository before changing this topic");
  }
  if (history("diff", "--cached", "--name-only", "--", ...files)) throw new Error("Commit staged memory edits first");
  // Do not make an uncommitted correction visible on the next startup if Git rejects it.
  const changes = [];
  const change = (file, prior, next) => {
    if (prior === next) return;
    if (next === null) rmSync(file);
    else replace(file, next);
    changes.push({ file, prior, next });
  };
  try {
    if (path) change(path, old?.text ?? null, text);
    change(index, before, after);
    history("add", "--", ...files);
    history("commit", "-q", "--only", "-m", `${agent}: ${op} ${req.scope} ${op === "refresh" ? "index" : id}`, "--", ...files);
  } catch (error) {
    for (const { file, prior, next } of changes.reverse()) {
      if (read(file) !== next) continue;
      if (prior === null) rmSync(file);
      else replace(file, prior);
    }
    throw error;
  }
  return { changed: true, scope: req.scope, id, revision: text ? digest(text) : null };
}

export async function request(req, cwd, agent, session) {
  const { op, scope, id } = req;
  if (op === "list") return list(scopeDir(scope, cwd));
  if (op === "get") return topic(scopeDir(scope, cwd), id);
  if (!["put", "forget", "refresh"].includes(op)) throw new Error("Unknown memory operation");
  if (scope === "global" && op !== "refresh" && req.confirmed !== true) throw new Error("Global changes require explicit user consent");
  if (!["claude", "fx", "agy"].includes(agent) || !/^[\w.:-]{1,160}$/.test(session || "")) throw new Error("Missing agent or session");
  return locked(() => save(scopeDir(scope, cwd, true), req, agent, session));
}
