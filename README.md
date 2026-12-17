# plugins

A personal marketplace of reusable skills, MCP integrations, and agent workflows.

## Plugins

- [`dev`](docs/dev.md) — Plan-driven software development: explore, plan, execute, review
- [`git`](docs/git.md) — Commit, PR, and branch cleanup with a fixed safety floor
- [`arch`](docs/arch.md) — Technology-selection decision frameworks, one skill per domain
- [`market`](docs/market.md) — Onboard project-owned plugins into a user-selected marketplace
- [`memory`](docs/memory.md) — Local Markdown memory shared by Claude Code, fx and agy with Git history
- [`gpt-image`](docs/gpt-image.md) — Generate and edit images with OpenAI GPT Image 2/2.5/2.6, including GIF and editable SVG

## fx (experimental)

Install or update all six mods from any directory (requires fx, Git and Node.js 22+):

```sh
curl -fsSL https://raw.githubusercontent.com/myWsq/plugins/main/install-fx.sh | sh
```

Review pending dev and memory hooks with `fx hook list` before trusting them. Try `$dev-explore` or browse
`/skills`. See [fx installation](docs/fx.md) for selecting mods, skipping hooks and local installs.

## agy

Install or update all six plugins in agy, the Antigravity CLI (requires agy, Git and Node.js 22+):

```sh
curl -fsSL https://raw.githubusercontent.com/myWsq/plugins/main/install-agy.sh | sh
```

The dev and memory plugins run hook scripts while enabled; `agy plugin disable <name>` turns one
off. See [agy installation](docs/agy.md) for selecting plugins, skill names and hooks.

## Claude Code

```text
/plugin marketplace add myWsq/plugins
/plugin install <plugin-name>@plugins
```

This repository is generated from [myWsq/plugins-builder](https://github.com/myWsq/plugins-builder).
Do not edit generated files by hand.
