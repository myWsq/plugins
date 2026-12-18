# dev

`dev` is a small collection of agent skills for plan-driven software development. It splits a development task into three explicit phases — exploration (the product behaviour first when the change is perceptible, then the code), implementation planning, and plan execution — and front-loads every decision that needs a human into the first phase. Everything you must decide is settled at exploration's fixed gates — the product confirmation for a perceptible change, and the departure check at the end; the rest of the chain then runs to the endpoint you chose without asking again.

The division of labor: the orchestrating agent clarifies what the consumer of the change will see and do, explores the code, grills the requirement into a converged direction, writes the plan, and reviews the result. The orchestrator implements the plan itself when the task needs no tier other than its own, and delegates to a host subagent on another tier — or on its own tier when the work runs concurrently.

For fx, see [mod installation and optional hooks](fx.md). Invoke `$dev-explore`, `$dev-write-plan`, or
`$dev-execute-plan`. For agy, see [plugin installation and hooks](agy.md), and name `dev-explore`,
`dev-write-plan`, or `dev-execute-plan` in your message. The automatic PR exception described below
requires a Claude publish block; fx and agy workspace hooks never grant it.

## Skills

| Skill | Purpose | Output |
| --- | --- | --- |
| `dev:explore` | Read-only exploration: for a change its consumer can perceive, clarify the product first — interaction flow, states, UI structure, scope — from the product surface and confirm it; then map the relevant code, grill the technical design question by question until it holds up, compare approaches, and close with the departure check. Can also stress-test an existing plan or design. | Product conclusions when the change is perceptible, a codebase map, resolved decisions, an approved direction, and the departure-check answers. |
| `dev:write-plan` | Turn the converged requirement into a self-contained plan — a decision record plus an execution brief sized to the executor — or, when it decomposes safely, a parallel plan group (contract → parallel members → integration). From the repository's main worktree, it first cuts a branch and worktree named after the requirement and continues there. | `wiki/plans/YYYYMMDD-*.md` plus the `wiki/plans/README.md` index — on a `dev/YYYYMMDD-*` branch under `.claude/worktrees/` when it moved off the main worktree. |
| `dev:execute-plan` | Execute a plan on the current branch — fanning it out into concurrent work packages in per-package worktrees when its milestones are independent — or a parallel group concurrently in per-plan worktrees, by default dispatching implementation to a host subagent using `opus` where supported, otherwise the host default, then verify every done criterion, review the diff, and merge. | Implementation commits and plan status updates on the current branch — plus, from a linked worktree, a pull request when the plugin's publish check passes. |

The skills can be used independently, but they are designed to run as a chain:

```text
dev:explore ──> dev:write-plan ──[plan audit]──> dev:execute-plan
 discussion       plan            optional audit   implementation + verification
```

The plan audit appears in the chain only as that optional review, chosen at the departure check. It is not a skill you invoke: for a second opinion during exploration or planning, use what your host provides — in Claude Code, its built-in advisor. Execution deliberately goes without one; see below.

The departure check determines where the chain stops: discussion ends in chat, and autopilot continues through execution and verification — optionally with an audit of the finished plan on the way. Readiness does not expand authorization. STOP and BLOCK conditions still halt the chain — those are safety stops, not confirmations — and merging always requires an explicit user request. Pushing and opening a PR do too, with one exception: a finished implementation run in a linked worktree pushes its branch and opens a pull request when the plugin's publish check passes (see step 3).

## How the flow works

### 1. Explore and grill (`dev:explore`)

`dev:explore` modifies nothing. It triages the request first, and for a change its consumer can perceive — a page, a flow, copy, a CLI command or its output, the shape of an API call — it **clarifies the product before reading the implementation**: it looks only at the product surface the consumer already sees, grills the consumer and trigger, product form, interaction flow, structure-level UI (layout, components, the empty/loading/error/success states, key copy), scope, and consumer-visible acceptance, then confirms the conclusions in one structured question. Visual design stays with the project's design system. Internal changes — bug fixes, refactors, infrastructure, performance — skip this stage.

Then it reads the relevant code, validation commands, and conventions, and clarifies the design by **grilling by default**: it settles only the decisions worth settling before code is written — those expensive to reverse, or where a competent implementer could reasonably go another way — asking one question at a time with a recommended answer, answering from the codebase instead of asking whenever it can, and reusing the product conclusions. Approaches are compared only where a real fork exists. The direction is stated as short as the risk allows, at the altitude of boundaries and contracts rather than edits, and names what is left to implementation. Say "don't grill me" to switch to minimal questioning. It can also stress-test an existing plan or design document, producing revision notes instead of a new direction.

Exploration then closes with the **departure check** — the workflow's last confirmation gate, and a fixed one: whenever the chain continues into planning it asks a single structured question bundling the same three items, even for a small change where every item already has a recommended value.

1. **Direction** — the approved direction, restated in one or two sentences.
2. **Execution mode** — the question defined canonically in `dev:execute-plan`: the generic subagent on `sonnet`, `opus`, or `fable`, or self-execution. The recommendation compares the tier the task's difficulty calls for (opus when unsure) with the orchestrator's own tier, read from the injected `<dev-orchestrator>` block: a different tier recommends the subagent on that tier; the same tier recommends self-execution, unless concurrent execution is already evident (a plan group, or plainly independent milestones), which recommends the same-tier subagent. Answering here is final.
3. **Autopilot** — confirm that `dev:write-plan` and `dev:execute-plan` then run to completion without further confirmation, either as **plain autopilot** or with the **plan audit**: `dev:write-plan` sends the finished plan to a top-tier subagent that reads the code itself, revises it on the findings, and continues into execution without stopping. When the plan audit is available — a subagent tool present and the orchestrator not already on the audit's tier — plain autopilot is recommended by default, with a one-clause reason. The plan audit is recommended only when that reason names, for this plan, a situation where a plan error would surface only after execution and cost a lot: irreversible or external side effects (data migration, deletion, publishing, calls to external services); an amplified error (a plan group or several work packages building on one shared contract); a gap verification cannot close (the plan and its done criteria rest on the same unverified premise about the code); or a hard part beyond opus's reliable range (concurrency, security, intricate algorithmic correctness). Settling design decisions or touching a contract alone does not call for it. It is judged from the plan, not from the chosen execution mode. When the audit is unavailable, the option is omitted and plain autopilot is recommended.

The workspace is not one of them. Where the work happens is read off the injected `<dev-workspace>` block rather than confirmed: from the main worktree `dev:write-plan` cuts the requirement's branch and worktree and continues there; inside a linked worktree it stays put. The departure check states which of the two will happen, along with any pending changes that would stop the move, as information — saying "plan here" is still an override, it is just no longer a question.

The three answers become the **start contract** the three skills share — `Direction and scope`, `Stop after`, `Execution` — carried through the handoff and recorded in the plan with each value's basis, next to the `Workspace` value the planner inspected. Downstream skills treat them as standing authorization and never re-ask; a later explicit user instruction supersedes an older plan field. A mode the host cannot support falls back per `dev:execute-plan`'s rules and is reported, never silently.

Expected behavior for common requests:

| Request or condition | Result |
| --- | --- |
| "Implement this with opus and verify it." | Reuse the named model at the departure check's execution item rather than offering the menu; still confirm direction and autopilot once. |
| "Think through how this could work." | Discuss and stop; no departure check, no execution question. |
| "Audit the plan, then go ahead." | Take the plan audit at the departure check; write the plan, revise it on the findings, and continue into execution. |
| "Now execute that plan." | Resume with the recorded execution mode; do not re-run the departure check. |
| The host has no subagent tool | Fall back to self-execution and say so in the report; no other agent type is ever substituted. |
| A material product decision remains open | Settle it in step 2's product confirmation before the technical grilling starts. |

### 2. Plan (`dev:write-plan`)

`dev:write-plan` writes one plan per requirement under `wiki/plans/`, in three parts for three readers, after `Execution:`, `Stop after:`, `Plan review:`, and `Workspace:` fields carrying the departure-check answers and their basis:

- **Record** — for reviewers and future readers: the requirement, carrying the product conclusions when the change is perceptible; the settled decisions, numbered, each with what it rejected and the evidence it rests on; and a **Discussion log** of the questions put to you, the options and your answers, plus what planning and the plan audit decided on their own. It holds no implementation, so it still reads true after the code moves on.
- **Execution brief** — the only part a delegated executor receives: a goal, ordered tasks grouped by milestone (each with where to change, what to change, the target state, and the tempting wrong move to avoid), what is left to the executor's own call, landmines, the scope boundary, and when to stop and report.
- **Verification** — for the orchestrator: milestone validations, commands, done criteria, merge and deploy notes.

The implementation design happens in the planner, not the executor. The planner has read the code and usually runs the stronger model; the executor is often a faster, weaker one, and every decision left to it is made by the weakest participant. So the brief is sized to the tier recorded in `Execution:`: for `subagent(sonnet)` it lists every edit site with a quoted anchor and its target state — behaviour, output, invariants, tests — and writes code or exact text only where a decision lives at that level, so the executor neither searches nor decides, only writes; for opus, fable, or self it stays at one task per milestone outcome and leaves the edits inside it to the executor. Decisions reach the brief as imperative constraints on the tasks they govern, tagged with their decision number; their reasoning stays in the Record, out of the executor's way. The planner never edits source code and never re-asks settled decisions; minor decisions that surface during planning are made following the approved direction and recorded in the plan.

Under `Plan review: audit` it sends the finished plan to a top-tier subagent once before handoff, following `references/plan-audit.md`. Findings inside the approved direction — a loosely worded decision, a missing landmine, a scope or done-criteria gap, a wrong command — are folded into the plan and marked `(revised on plan audit)`; a finding that undermines the direction or the requirement itself is a STOP, reported to you with its evidence. If the audit cannot be dispatched, the plan is not executed unreviewed — the chain stops and reports why. When the orchestrator itself already runs on the audit's tier — the hook-injected `<dev-orchestrator>` block says `top-tier: yes` — the departure check does not offer the review and `dev:write-plan` skips it, recording why in the plan.

**Off the main worktree.** When the session is in the repository's main worktree — on any branch — `dev:write-plan` first cuts a branch `dev/YYYYMMDD-slug` and a worktree `.claude/worktrees/YYYYMMDD-slug` from the current `HEAD`, named after the requirement with the same id as the plan, and switches the session into it. The plan commit, the implementation commits, and the status updates all land on that branch; the main worktree keeps its branch untouched, and merging back is yours to request. A dirty tree stops the move rather than leaving uncommitted changes behind; the agent reports the pending changes. The planner installs nothing there — `dev:execute-plan` installs dependencies at preflight. Say "plan here", or start from an existing linked worktree, to skip the move.

In Claude Code the plugin's hooks tell the agent where it is instead of leaving it to probe git: a command hook (`hooks/context.mjs`, Node.js 22 or later on `PATH`) injects a `<dev-workspace>` block — `kind` main or linked, `path`, `branch` — at session start (including resume and compaction, computed from the session's current directory), and refreshes it with a `pending` entry count whenever `dev:explore`, `dev:write-plan`, or `dev:execute-plan` starts; at `dev:execute-plan`'s start, and at compaction or resume in a linked worktree, it adds the `<dev-publish>` block described under step 3. At session start and the two planning skills' starts it injects a `<dev-orchestrator>` block — `model`, the active model identifier, and `top-tier`, whether that model is the tier the plan audit dispatches — taken from the hook's `model` field at session start and otherwise from the last assistant entry in the session transcript, so a `/model` switch is picked up by the next skill start; when neither source names a model the block is omitted rather than guessed. The skills read the latest block and fall back to `git worktree list` and `git status --porcelain` only when none is present or a worktree switch has superseded it, so other hosts keep working. Every injection from the plugin is delimited this way so the agent can locate it and tell it from repository content; the blocks carry facts, and what to do with them lives in the skills. The hook never blocks a tool call: a failed snapshot injects nothing.

**Working principles ride with every session.** The plugin ships `hooks/principles.md` — how to communicate, which instruction wins, how to execute, test, and delegate — and the same `SessionStart` hook injects it verbatim as a `<dev-principles>` block on startup, resume, clear, and compaction, so the guidance survives context compaction without being repeated on every prompt. Unlike the other two blocks it carries guidance, not facts: it applies to every task in the session, whether or not a `dev` skill runs. It ranks below system and platform constraints and below the user's current explicit instruction, and a project's `AGENTS.md` supplements or overrides it within that project. Skill starts never re-inject it. Edit the file to change the guidance; a missing or empty file just drops the block.

Hosts that manage worktrees themselves are handled the same way in `dev:write-plan` and in `dev:execute-plan`'s concurrent execution: when a guard hook denies `git worktree add`, the skill follows the replacement the denial names and nothing more: it creates the branch itself at the intended start point when the replacement would pick its own, asks the replacement for a worktree on that existing branch, and accepts it only once `git worktree list` shows it with its `HEAD` at that start point. Removal goes through the replacement named for it as well. The skills never name a particular host; what a host does beyond its denial is that host's concern. The skill never falls back to the host's generic enter-worktree tool for creation, since that branches from the remote default branch.

When a requirement genuinely decomposes, it may become a **parallel plan group** instead of one plan — but only if the split passes all three parallel-safety criteria: disjoint scopes (shared surfaces such as manifests, route registration, and migrations go to a serial contract plan), a frozen contract between the members, and enough implementation bulk per member to outweigh the merge and review overhead. The canonical shape is contract plan → parallel members → integration plan. A group is for a split that needs such a designed boundary; independent milestones inside one plan need no group — `dev:execute-plan` fans them out at dispatch (see below). Parallelism is a byproduct of a split that meets the bar, not a goal, and the plan's Execution brief states how its milestones depend on each other so the executor can read independence off the plan.

### 3. Execute and review (`dev:execute-plan`)

Two execution modes:

| Mode | When | Notes |
| --- | --- | --- |
| Subagent | The task needs a tier other than the orchestrator's, or the work runs concurrently; requires a subagent/task tool (e.g. Claude Code's `Agent`). | Dispatches the host's generic subagent with `model: sonnet`, `model: opus`, or `model: fable` as chosen, only where the host supports the alias, otherwise the host default; runs inside the host's existing permission envelope, so no extra consent is needed. A request to delegate that names no tier, and a legacy recorded value, run as `subagent(opus)`. On agy, the subagent is a `swarm` worker instead; see below. |
| Self-execution | The task needs no tier other than the orchestrator's own; also the fallback when no subagent tool exists. | The orchestrator implements directly, committing each validated step. |

The execution-mode question therefore has exactly four answers, defined in tier order — `subagent(sonnet)`, `subagent(opus)`, `subagent(fable)`, and `self` — presented with the recommended one first, and the answer lands in the plan's `Execution:` field. The plugin ships no agent definitions of its own: every delegated run goes to the host's generic subagent on a Claude tier, so there is nothing to discover, verify, or pin, and the skills never run model discovery or dispatch any other agent type. An older plan that still records a retired `dev:<vendor>-executor` value runs as `subagent(opus)`, and the report states the mapping.

On agy, the three tiers are agy's models, in the same positions: `hydrogen` (`gemini-4-hydrogen-high`) for `sonnet`, `neon` (`gemini-4-neon-high`) for `opus`, and `carbon` (`gemini-4-carbon-high`) for `fable`. The four answers there are `subagent(hydrogen)`, `subagent(neon)`, `subagent(carbon)`, and `self`, and a plan recorded on the other host is read by position. Delegation runs as a worker of agy's `swarm` tool pinned to the tier's model id, and the plan audit's reviewer is a `carbon` worker; a refused model or exhausted quota falls back to self-execution, or stops an audit, rather than switching models. See [agy plugins](agy.md).

Regardless of mode, the orchestrator verifies the result itself: it re-runs every done criterion, reads the full diff against the recorded baseline, checks that only in-scope files changed and that nothing is left uncommitted, and reviews tests for meaningful assertions. Delegated work that needs fixes goes back to the executor as concrete revision feedback (at most two rounds) before the plan is marked BLOCKED.

The execution brief is a snapshot taken at planning time. Before dispatching, the orchestrator refreshes it when it no longer fits: drift touches a file a task anchors in, the run goes to `subagent(sonnet)` but the brief was written at milestone granularity, or the plan predates the brief. Re-anchoring is design work, so it stays with the orchestrator instead of falling to the executor, and the refresh is noted in the Discussion log. When the run ends, the orchestrator appends an **Outcome** to the plan — status, the mode actually run, the commit range, accepted deviations, follow-ups — so the plan records what happened as well as what was intended.

The roles are split deliberately: the delegated executor **implements only** — it receives the plan's execution brief and nothing else, writes the code and the tests the brief requires, formats the files it changed with the project's formatter — formatting is writing, not checking — and runs no validation commands at all. Every check runs on the orchestrator's side, cheapest first: mechanical checks (unit tests, typecheck, lint), then code review, then acceptance-tier verification — e2e/UI suites, anything needing a running app, browser, or external service, a verify skill. Failures return to the executor as concrete revision feedback carrying the error output. The executor's self-verification would never be accepted as evidence anyway, and self-validation invites fix-loops that bleed effort away from the implementation.

Nobody consults the host's advisor during execution — not the executor, not a self-executing orchestrator, not the verifying one — overriding the host's own guidance to do so. Second opinions belong where the design is still open: exploration, and the optional plan audit. Once a plan exists, whatever it leaves open is the executor's call, reported and then judged in verification; an advisor call blocks the turn, and an executor would pay for one at every milestone.

**Concurrent execution.** Under delegation the orchestrator decides, without asking, whether one plan runs as a single unit or as several **work packages** — one subagent per package, each in its own git worktree and branch cut from the recorded baseline. It reads the partition off the plan, never off the code: it splits only along milestones the plan declares (or plainly shows) to be independent, whose in-scope paths partition cleanly with no shared surface such as a manifest, registration, or barrel index, where each package is a slice of behaviour together with its tests, and where each package carries enough work to outweigh dispatch, dependency install, review, and merge. When in doubt, or when the plan is silent, the plan runs as one package — which is exactly today's behaviour. "Don't split" or "split this" in the conversation overrides the judgment.

Each package is verified in its own worktree as it finishes — scope, milestone validations, full code review — then the passing branches are merged back one at a time, and the plan's commands, done criteria, a targeted coherence review, and the acceptance tier run once on the merged result. A wrong split is the orchestrator's mistake, not the plan's: a package that turns out to need a sibling's files, or two packages colliding at merge, falls back to finishing the remaining work serially on the merged branch — never a BLOCK.

A **parallel group** uses the same mechanics, one worktree per member plan. Because the planner drew the members' disjoint scopes with exploration context, a merge conflict there is evidence of a scope violation and is handled as a verification failure, never resolved silently.

Set expectations accordingly: work packages remove the authoring cost of a plan group for plans whose milestones are genuinely independent. They do not find parallelism the planner could not see, and most single-requirement plans still run as one package.

**Pull request at close.** A run that ends COMPLETE or APPROVE in a linked worktree pushes its branch and opens a pull request against the remote branch the main worktree's branch currently tracks — normally the one the plan's branch was cut from — once, for the whole plan or group; package and member branches are never pushed. The agent does not decide whether that is possible: when `dev:execute-plan` starts — and again when a session in a linked worktree compacts or resumes, so a long run still has the verdict at close — the plugin's hook checks it and injects a `<dev-publish>` block — `pr: available` with `remote`, `host`, and `base`, or `pr: unavailable` with one `reason`. It is available only when the session is in a linked worktree on a branch, the main worktree's branch tracks a remote branch (that is the base; the hook never guesses one), the remote's push URL names a network host, and `gh auth status --hostname <host>` passes within five seconds. An SSH host alias fails that check and is reported under the alias. Without the block, or with `unavailable`, nothing is pushed and the report says why. Saying "don't open a PR" skips it; merging stays yours.

The pull request body deliberately leaves out what the diff already shows — no change summary, no file list. Its material is gathered upstream rather than at close: plans gain an optional **Merge and deploy** section recording what exploration and planning found, and a delegated executor reports anything its implementation added. After a line naming the plan file the body carries only what a reviewer cannot read off the code: what to check before merging that CI will not (acceptance checks that could not run, manual verification, dependencies on other work), what deployment needs (environment variables by name, migrations and their order, configuration, flags, rollback), accepted deviations from the plan's decisions, and follow-ups. Empty sections are dropped. If the main worktree's branch had unpushed commits when the plan's branch was cut from it, those commits are part of the pull request too.

## Plan audit

Under `Plan review: audit`, `dev:write-plan` dispatches the host's generic
subagent on the top Claude tier (`fable`) and briefs it as a reviewer: audit
rather than implement, read the repository and run read-only commands such as
`git diff` and non-mutating checks, answer. There is no reviewer agent
definition and no prompt template — `dev:write-plan`'s
`references/plan-audit.md` states the principles every brief must carry (the
role, the read-only boundary, the shape of a useful answer), and the
orchestrator writes each brief in its own words. Pass the tier explicitly: a
subagent dispatched without a `model` inherits the orchestrator's, and a
reviewer at or below the model it reviews is worse than none.

Its leverage is not only the tier. It arrives with fresh context, reads the
code itself instead of trusting the plan's account of it, and is asked for a
verdict rather than a diff — so what comes back is a judgment you act on, not
work you have to review. That is also what a reviewer reading only the
conversation cannot do: check a `file:line` the plan cites but nobody opened,
or a validation command nobody ran.

The audit has exactly one trigger: the departure check chose it. There is no
skill to invoke by name and no path for the agent to start one on its own
judgment. For a second opinion at any other moment of exploration or
planning — on a design, on a draft — use what your host provides; Claude Code
has a built-in advisor for exactly that, and this plugin deliberately leaves
that job to it. `dev:execute-plan` does not consult it at all: by then the
design is settled, and each call would stall the implementation.

## Example prompts

```text
Use dev:explore to understand how authentication works in this repo.
Use dev:explore to grill me about this refactoring idea before we plan it.
Use dev:explore to stress-test wiki/plans/20260821-share-link-claim before we execute it.

Use dev:write-plan to plan adding password reset support.
Use dev:write-plan to turn this bug report into an implementation plan.

Use dev:execute-plan to implement wiki/plans/20260821-share-link-claim.
Use dev:execute-plan to execute the next TODO plan.
Use dev:execute-plan to delegate wiki/plans/20260822-rate-limit-headers to a subagent and review the result.
Use dev:execute-plan to run plans 002 and 003 in parallel.
Use dev:execute-plan to implement wiki/plans/20260821-share-link-claim without splitting it.
```

## License

MIT
