# plugins

A personal marketplace of reusable skills, MCP integrations, and agent workflows.

## Plugins

- [`dev`](docs/dev.md) — Plan-driven software development: explore, plan, execute, review
- [`git`](docs/git.md) — Commit, PR, and branch cleanup with a fixed safety floor
- [`arch`](docs/arch.md) — Technology-selection decision frameworks, one skill per domain
- [`market`](docs/market.md) — Onboard project-owned plugins into a user-selected marketplace
- [`gpt-image`](docs/gpt-image.md) — Generate and edit images with OpenAI GPT Image 2/2.5/2.6, including GIF and editable SVG

## fx (experimental)

From a local checkout of this generated repository, run `fx config set experimental.mods true`
then `fx mod add ./plugins/dev`. Use `$explore` or browse `/skills`. See the
[fx installation guide](docs/fx.md) for all five mods, updates, and optional dev hooks.

## Claude Code

```text
/plugin marketplace add myWsq/plugins
/plugin install <plugin-name>@plugins
```

This repository is generated from [myWsq/plugins-builder](https://github.com/myWsq/plugins-builder).
Do not edit generated files by hand.
