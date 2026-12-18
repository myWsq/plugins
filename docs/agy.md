# agy plugins

Tested with agy (the Antigravity CLI) 1.5.32; the dev skills' `swarm` dispatch was measured on
agy 1.6.0. Every plugin with skills ships a native agy plugin
at `agy/<name>/` in the generated marketplace. The build and the marketplace release do not
change your agy settings.

## Install

With curl, Git, Node.js 22+ and agy on your PATH, install or update all plugins from any
directory:

```sh
curl -fsSL https://raw.githubusercontent.com/myWsq/plugins/main/install-agy.sh | sh
```

To install a subset, name the plugins after `sh -s --`:

```sh
curl -fsSL https://raw.githubusercontent.com/myWsq/plugins/main/install-agy.sh | sh -s -- dev git
```

The [bootstrap script](../install-agy.sh) clones the published `myWsq/plugins` main branch into
`${XDG_DATA_HOME:-$HOME/.local/share}/mywsq/plugins`, the same checkout the fx installer uses,
and runs its `install-agy.mjs`. Repeat the same command to fast-forward the checkout and update
the plugins. It stops on a wrong origin, branch, local commits or working tree changes.

The command executes code from the latest release. To review it first, clone the generated
repository yourself and inspect both scripts and the bundles before running
`node install-agy.mjs` (or `node install-agy.mjs dev git`) from that checkout. From a builder
checkout, `npm run install:agy` builds and installs an unpublished build from `dist/agy/`.

The installer checks each bundle's manifest against the marketplace index, then runs
`agy plugin install` for each selected bundle. agy copies the bundle into its own plugin directory
and keeps no record of where it came from, so the installer records the path and a digest of each
copy it makes in `${XDG_DATA_HOME:-$HOME/.local/share}/mywsq/agy-plugins.json`. Before changing
anything, it refuses when agy already has a plugin of a selected name that is disabled, that this
installer did not install, or whose installed copy changed since; the message names the plugin and
the directory to inspect. It never writes agy's `hooks.json`, `config.json` or `plugins.json`. It
ends with `agy plugin list`.

| Plugin | Skills |
| --- | --- |
| dev | `explore`, `write-plan`, `execute-plan` |
| git | `commit`, `push`, `pr`, `clean` |
| arch | `web`, `server`, `monorepo` |
| market | `onboard` (for Claude Code marketplaces) |
| memory | `manage`, `review` |
| gpt-image | `gpt-image`, `get-prompt-from-image` |

The skills carry the same names and text as the Claude Code plugins. agy namespaces them by
plugin, so invoke one as `/<plugin>:<skill>`, for example `/dev:explore how does the build work?`.
The external [gpt-image](gpt-image.md) plugin includes the upstream runtime; it still needs its
own dependencies and credentials. Installing a plugin does not convert Claude agents, commands, or
MCP configuration into agy equivalents.

## Hooks

The `dev` and `memory` plugins ship a `hooks.json` at the plugin root, and agy runs those hook
scripts whenever the plugin is enabled. There is no separate trust step and no option to install
without them: to stop a plugin's hooks, turn the plugin off with `agy plugin disable dev` (or
`memory`), and back on with `agy plugin enable`. Review `hooks.json` and the scripts under
`hooks/` before installing. Node.js 22+ and Git must be on the hooks' PATH. A failing hook injects
nothing and blocks nothing.

- dev, `SessionStart`: the working principles (`<dev-principles>`) and a Git workspace snapshot
  (`<dev-workspace at="session-start">`), the same two blocks Claude Code gets at session start.
- dev, `PreInvocation`: on the first model call of a turn whose message names `dev:explore`,
  `dev:write-plan` or `dev:execute-plan` as a whole word, a refreshed snapshot
  (`<dev-workspace at="dev:explore">` and so on) with the count of pending changes. Every other
  model call gets nothing.
- dev, `SessionStart` and `PreInvocation`: the session model agy reports, as
  `<dev-orchestrator>` with `model` and `top-tier` (`yes` for a Carbon model), at session start and
  when the turn names `dev:explore` or `dev:write-plan`; a turn naming `dev:execute-plan` gets
  none. A model name with characters outside letters, digits, spaces and `( ) . _ : / -` drops
  the block.
- memory, `SessionStart`: the shared memory instructions, the latest personal and project
  indexes, and the helper command for this conversation. See [Shared memory](memory.md).

The dev hooks never report whether a pull request can be opened, so on agy the dev skills leave
the branch unpublished unless you separately ask to publish.

On agy the dev skills offer the execution tiers `hydrogen` (`gemini-4-hydrogen-high`), `neon`
(`gemini-4-neon-high`) and `carbon` (`gemini-4-carbon-high`), in the positions Claude Code gives
`sonnet`, `opus` and `fable`. A delegated run is a worker of agy's `swarm` tool pinned to the
tier's model id, and the plan audit is offered with a Carbon reviewer unless the orchestrator
already runs on Carbon. When agy refuses the model or its quota is exhausted, execution falls back
to the orchestrator itself and an audit stops the run; neither switches to another model. `swarm`
is a preview feature, and every worker uses your quota for its model.

Known gap: when the model starts a dev skill on its own, without your message naming it, no hook
fires, so the skill works from the session-start snapshot or inspects Git itself.

Known limitation: the bodies of `dev:execute-plan` and `dev:write-plan` exceed agy's 24000-byte
skill body limit. `agy plugin validate` warns that only the first 24000 bytes are loaded, so
`agy plugin validate --strict` fails for the dev plugin only; it passes without `--strict`, and
the other plugins pass with it. In agy 1.6.0 a slash command loads the first 24000 bytes and ends
the text with a `<truncated … bytes>` marker. The start contract at the top of each dev skill
tells the agent to read `SKILL.md` as a file in full when it sees that marker, so the skills
depend on the agent following that instruction.

## Update or remove

Rerun the install command, or `node install-agy.mjs` in an updated checkout, to replace each
recorded copy with the current bundle; review changes to the hook scripts first. The installer
will not replace a plugin you disabled: enable it again first, or name only the other plugins.
`agy plugin uninstall dev` removes a plugin; the installer installs it afresh on its next run.
