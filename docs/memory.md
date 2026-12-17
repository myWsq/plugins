# Shared memory

The `memory` plugin gives Claude Code, fx and agy one local set of editable Markdown notes. It needs Node.js 22+ and Git on each host's PATH. No daemon, MCP server, remote repository or embedding service is required. The plugin does not import or remove legacy notes, change Claude settings or grant hook trust.

## Activate

- Claude Code: install `/plugin install memory@plugins` from this marketplace. For a local build, launch `claude --plugin-dir ./dist/plugins/memory`. Check `/hooks` for SessionStart and PreToolUse. Turn off auto memory in `/memory` or set `"autoMemoryEnabled": false` in your user settings, then start a new session. Check project overrides if native memory is still enabled. Turning it off does not delete any notes; preserve old notes before switching.
- fx: follow [fx installation](fx.md), selecting `memory` if installing a subset. From a generated marketplace root use `node install-fx.mjs memory`. Review `fx hook list` in the intended workspace, then run `fx hook trust` yourself only if you trust all listed hooks. Restart. Registration is separate from mod installation. `--no-hooks` leaves existing registrations alone.
- agy: follow [agy installation](agy.md), selecting `memory` if installing a subset. From a generated marketplace root use `node install-agy.mjs memory`. The plugin registers its `SessionStart` hook itself and agy runs it whenever the plugin is enabled; `agy plugin disable memory` turns it off. Start a new conversation after installing. In agy the skills are `memory-manage` and `memory-review`; name one in your message.
- Keep normal host permissions. The helper uses a directory outside the project. A host may ask for approval or block it; inspect the request rather than granting broad file access. Without a running startup hook, automatic recall and the helper command are unavailable.

## Everyday use

The startup hook injects the latest personal and current-project indexes, not the topic bodies. Empty scopes need no setup. The agent retrieves details when relevant, saves durable project feedback and decisions, and briefly reports changes. Automatic selection is model behavior, not a process that copies every conversation. Inferred personal preferences require confirmation before they apply across projects. To bypass that question, explicitly say “remember this for all projects”. Current instructions override memory.

| Intent | Claude Code | fx | agy |
| --- | --- | --- | --- |
| Recall, save, correct, forget | `/memory:manage` | `$memory-manage` | `memory-manage` |
| Review, merge, prune, refresh an index | `/memory:review` | `$memory-review` | `memory-review` |

Try asking Claude to remember a project decision with a short reason. Open fx or agy in the same repository and ask for that reason. Correct the decision there, then open a fresh Claude session and ask again. An already running conversation can still contain old context: explicitly ask to re-read the topic. A separate repository should not see the decision.

The Claude guard rejects direct Write, Edit, MultiEdit and NotebookEdit calls under the native `projects/<project>/memory/` tree in the Claude config directory or a user-configured `autoMemoryDirectory` in JSON settings. It points Claude to the shared skill. It does not police Bash, aliases, project settings overrides, arbitrary MCP tools or reads. Disable native auto memory as well; the guard is not a filesystem sandbox. No hooks touch chat transcripts.

## Data and recovery

`~/.local/share/agent-memory/` is independent of the plugin and project. The first change initializes local Git history. `global/` holds personal notes. `projects/<slug>-<hash>/` uses the canonical Git common directory, or the real working directory outside Git. Worktrees share history; another clone or a moved checkout has a different identity. This is recall scoping, not access control against other programs running as you.

Each topic is a Markdown file with a one-line description, type, last writer, session ID (or startup identifier) and timestamp in frontmatter. Edit the topic, not `MEMORY.md`: it is a derived index, rebuilt on writes or explicit refresh. Use lowercase ASCII topic IDs with digits, underscores or hyphens, starting with a letter or digit; `memory` is reserved. Commit deliberate manual changes by name in the memory repository before letting agents overwrite them. Ask for an index refresh after changing descriptions, adding or removing files. The index holds at most 200 lines and about 24 KB per scope; each startup includes up to 3,500 characters per scope plus a continuation notice. The helper can list all topics.

The helper serializes changes and rejects stale revisions. If a write fails, inspect `git -C ~/.local/share/agent-memory status` before retrying. A stale `.write-lock` directory can be removed with `rmdir` only after checking that no writer is running. On a failed Git commit inspect staged files as well. `git -C ~/.local/share/agent-memory log --oneline` shows history. Forget removes a topic from active recall, **not** from past commits. Do not save secrets. No remote is configured by the helper; the model still receives recalled context and sees the requests it sends to the helper.

To stop using memory, disable the Claude plugin, remove its fx SessionStart group separately from the mod, and run `agy plugin disable memory` in agy. Review hook trust again. Restore the native toggle only if desired. Disabling the plugin does not remove stored data or history.
