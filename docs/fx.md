# fx mods

Tested with fx 0.0.20. Mods and hooks are separate experimental features. Both are off by
default; `experimental.mods` is also hidden from settings completion. The build and the
marketplace release do not change your settings or trust any hooks.

## Install

With curl, Git, Node.js 22+ and fx on your PATH, install or update from any directory:

```sh
curl -fsSL https://raw.githubusercontent.com/myWsq/plugins/main/install-fx.sh | sh
```

To select mods and skip hook setup, pass arguments after `sh -s --`:

```sh
curl -fsSL https://raw.githubusercontent.com/myWsq/plugins/main/install-fx.sh | sh -s -- --no-hooks dev git
```

The [bootstrap script](../install-fx.sh) clones the published `myWsq/plugins` main branch into
`${XDG_DATA_HOME:-$HOME/.local/share}/mywsq/plugins` and runs its `install-fx.mjs`. Repeat the
same command to fast-forward the checkout and update the mods. It stops on a wrong origin,
branch, local commits or working tree changes. Keep the checkout: fx records local source paths.

The command executes code from the latest release. To review it first, clone the generated
repository yourself and inspect both scripts and the mods before running `node install-fx.mjs`
from that checkout. From a builder checkout use `npm run install:fx` for an unpublished build;
the recorded source is then `dist/fx/`.

The script enables experimental mods and installs all available mods without per-mod prompts.
It updates existing installations and migrates old paths from this marketplace. Disabled,
broken, or unrelated mods with the same name stop installation rather than being replaced.
When installing `dev` or `memory`, it enables hooks and merges the selected groups into your user hook file
without removing other groups. It never grants trust. Review `fx hook list` in the intended
workspace and run `fx hook trust` yourself if you approve everything listed.

From inside the generated checkout you can also select mods or skip hook setup:

```sh
node install-fx.mjs dev git
node install-fx.mjs --no-hooks
```

`--no-hooks` leaves existing hooks and settings alone. For manual installation, run
`fx config set experimental.mods true` first, then choose the commands below:

| Mod | Install from the generated root | Skills |
| --- | --- | --- |
| dev | `fx mod add ./fx/dev` | `$dev-explore`, `$dev-write-plan`, `$dev-execute-plan` |
| git | `fx mod add ./fx/git` | `$git-commit`, `$git-push`, `$git-pr`, `$git-clean` |
| arch | `fx mod add ./fx/arch` | `$arch-web`, `$arch-server`, `$arch-monorepo` |
| market | `fx mod add ./fx/market` | `$market-onboard` (for Claude Code marketplaces) |
| memory | `fx mod add ./fx/memory` | `$memory-manage`, `$memory-review` |
| gpt-image | `fx mod add ./fx/gpt-image` | `$gpt-image`, `$get-prompt-from-image` |

In fx, use `/skills` to select by source when names collide. For example, send
`$dev-explore How does the build work?` instead of `/dev:explore`. See [fx Skills](https://fx.sh/docs/capabilities/skills).
The external [gpt-image](gpt-image.md) mod includes the upstream runtime; it still needs
its own dependencies and credentials. Installing a mod does not convert Claude agents,
commands, or MCP configuration into fx equivalents.

## Migrating from the shared bundles (v0.47.1)

The four local mods moved from `plugins/` to `fx/`. Short aliases such as `$explore` are no
longer installed. Update saved prompts to the names above. If `fx mod list` still shows an old
`plugins/<name>` source, run `node install-fx.mjs` for automatic migration. `fx mod update`
alone keeps the old path. To migrate manually instead, from the updated marketplace root:

```sh
fx mod remove dev
fx mod add ./fx/dev
```

Repeat for `git`, `arch`, and `market` if installed. `gpt-image` and its two skill names are
unchanged. An existing dev hook configuration still points to the installed `dev` mod.

## Optional memory hook

See [Shared memory](memory.md) for the store, activation and Claude setup. The installer merges
`fx/memory/hooks/fx.json` independently of dev. For manual installation enable experimental hooks,
merge its `SessionStart` group once and review trust as below. Installing a mod alone is not enough.

## Optional dev hooks

The skills work without hooks. To add working principles at session start and refresh Git
workspace facts on skill selection, review `fx/dev/hooks/fx.json`, `context.mjs`, and
`principles.md` first. Node.js 22+ and Git must be on the hook's PATH.

From the generated root, for a **new** user hook file:

```sh
fx config set experimental.hooks true
cp -n ./fx/dev/hooks/fx.json "${FX_HOME:-$HOME/.fx}/hooks.json"
fx hook list
```

If the file already exists, `cp -n` does not replace it. Instead append the groups from the
example to the corresponding arrays under `hooks` in that file, once. For project-only use,
merge into the project's `.fx/hooks.json` instead. Do not register both. Run `fx hook list`
in the intended workspace, review **all** pending hooks, then use `fx hook trust` only if you
trust them. Trust covers scripts that may change when the mod updates. No hook is registered
by `fx mod add` itself.

- `SessionStart` supplies the principles and workspace snapshot on startup or resume.
- `UserPromptSubmit` recognizes a leading `$dev-explore`, `$dev-write-plan`, or `$dev-execute-plan`.
- `PreToolUse` recognizes the same names in toolbox skill opens, not resource reads.

Names are not proof of mod identity. These hooks do not authorize publication, read Claude
transcripts, or check GitHub login. Verify the actual working directory after switching
worktrees. On fx, push or open a PR only on explicit request. Unsupported Claude model
aliases fall back to the host's default for implementation, not for a required audit.

## Update or remove

Update the source first (`git pull --ff-only` in the generated checkout, or rebuild `dist`),
review changes to trusted scripts, then run `fx mod update dev` or the corresponding mod name.
`fx mod disable dev` temporarily disables the mod; `fx mod remove dev` removes it. Remove the
groups you added for that mod from your hook file separately. Review any changes before trusting
that file again.
