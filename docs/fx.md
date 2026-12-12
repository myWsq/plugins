# fx mods

Tested with fx 0.0.20. Mods and hooks are separate experimental features. Both are off by
default; `experimental.mods` is also hidden from settings completion. The build and the
marketplace release do not change your settings or trust any hooks.

## Install

Use a local directory, not the marketplace URL: `fx mod add` expects a single `mod.json`
at the source root. Keep the directory for updates. From an empty working directory:

```sh
git clone --depth 1 https://github.com/myWsq/plugins.git
cd plugins
fx config set experimental.mods true
fx mod add ./plugins/dev
fx mod list
```

For a local builder checkout, run `npm run build` and `cd dist` instead of cloning and
entering the generated marketplace. Run only the `mod add` commands for the mods you want:

| Mod | Install from the generated root | Skills |
| --- | --- | --- |
| dev | `fx mod add ./plugins/dev` | `$explore`, `$write-plan`, `$execute-plan` |
| git | `fx mod add ./plugins/git` | `$commit`, `$push`, `$pr`, `$clean` |
| arch | `fx mod add ./plugins/arch` | `$web`, `$server`, `$monorepo` |
| market | `fx mod add ./plugins/market` | `$onboard` (for Claude Code marketplaces) |
| gpt-image | `fx mod add ./fx/gpt-image` | `$gpt-image`, `$get-prompt-from-image` |

In fx, use `/skills` to select by source when names collide. For example, send
`$explore How does the build work?` instead of `/dev:explore`. See [fx Skills](https://fx.sh/docs/capabilities/skills).
The external [gpt-image](gpt-image.md) mod includes the upstream runtime; it still needs
its own dependencies and credentials. Installing a mod does not convert Claude agents,
commands, or MCP configuration into fx equivalents.

## Optional dev hooks

The skills work without hooks. To add working principles at session start and refresh Git
workspace facts on skill selection, review `plugins/dev/hooks/fx.json`, `context.mjs`, and
`principles.md` first. Node.js 22+ and Git must be on the hook's PATH.

From the generated root, for a **new** user hook file:

```sh
fx config set experimental.hooks true
cp -n ./plugins/dev/hooks/fx.json "${FX_HOME:-$HOME/.fx}/hooks.json"
fx hook list
```

If the file already exists, `cp -n` does not replace it. Instead append the groups from the
example to the corresponding arrays under `hooks` in that file, once. For project-only use,
merge into the project's `.fx/hooks.json` instead. Do not register both. Run `fx hook list`
in the intended workspace, review **all** pending hooks, then use `fx hook trust` only if you
trust them. Trust covers scripts that may change when the mod updates. No hook is registered
by `fx mod add` itself.

- `SessionStart` supplies the principles and workspace snapshot on startup or resume.
- `UserPromptSubmit` recognizes a leading `$explore`, `$write-plan`, or `$execute-plan`.
- `PreToolUse` recognizes the same names in toolbox skill opens, not resource reads.

Names are not proof of mod identity. These hooks do not authorize publication, read Claude
transcripts, or check GitHub login. Verify the actual working directory after switching
worktrees. On fx, push or open a PR only on explicit request. Unsupported Claude model
aliases fall back to the host's default for implementation, not for a required audit.

## Update or remove

Update the source first (`git pull --ff-only` in the generated checkout, or rebuild `dist`),
review changes to trusted scripts, then run `fx mod update dev` or the corresponding mod name.
`fx mod disable dev` temporarily disables the mod; `fx mod remove dev` removes it. Remove the
three groups you added from your hook file separately. Review any changes before trusting
that file again.
