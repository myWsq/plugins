# Swarm Dispatch on agy

Use this reference on agy only. Claude Code and fx dispatch as `references/delegation.md` describes.

On agy, `dev:execute-plan` delegates implementation to workers of agy's `swarm` tool. This reference replaces the "Dispatch", "Monitor" and "Revise" mechanics of `references/delegation.md`; everything else there still holds. Its "Prompt" section defines what a worker is told, its "Concurrent units" and "Serial fallback" sections decide how many workers a dispatch has and where each one works, and its limit of two revision rounds per unit still applies. The `swarm` tool is available in an ordinary agy session: load no slash command or skill for it, including agy's own swarm skill.

## Model

Each execution mode names one model id:

| Execution | Model id |
| --- | --- |
| `subagent(hydrogen)` | `gemini-4-hydrogen-high` |
| `subagent(neon)` | `gemini-4-neon-high` |
| `subagent(carbon)` | `gemini-4-carbon-high` |

A recorded Claude tier is read by position, as the start contract says: `subagent(sonnet)` is `subagent(hydrogen)`, `subagent(opus)` is `subagent(neon)`, `subagent(fable)` is `subagent(carbon)`. When the user named a model or an effort in this conversation, use it as named instead of the id above. Do not look up the available models first: the `add` itself is the check, and a refusal takes the failure path below.

## Add

Add one worker per unit of work — the plan's single package, each work package of a split, or each member of a plan group:

`swarm{action:"add", name:"<worker>", model:"<model id>", brief:"<brief>"}`

- **Name**: lowercase, starting with a letter or digit, using only `a-z 0-9 - _`, at most 24 characters, and never `all`, `coordinator` or anything starting with `coordinator-`. A killed name cannot be reused, so give every worker of the session a new name — for example `exec-` plus a short plan slug, `pkg-` plus the package name, with `-2`, `-3` for a replacement.
- **Model**: the model id from above. The worker is pinned to it for its whole conversation.
- **Workspace**: pass no `workspace` argument. The worker shares your working copy; a concurrent unit works in the worktree its brief names, which you created per the skill's "Concurrent execution" section.
- **Brief**: everything the worker receives. It is the full delegation prompt that `references/delegation.md` defines — executor preface, the Execution brief verbatim, the safety rules, and the package brief when there is one — followed by:
  - the absolute path of the working directory to work in, with the instruction to address every file and every command through it;
  - the instruction to end with exactly one final message on the board: `@coordinator [done]` followed by its report when it finishes, or `@coordinator` followed by the reason when it stops to report under the brief's Stop and report if.

The brief is posted publicly on the swarm's board, where every member can read it. Keep secrets out of it, and anything not meant for every worker of the swarm.

Add every worker of a dispatch in the same turn, then end the turn. `post_message`, `read_board` and `swarm_wait` are not available until the turn after the first `add`; a worker's post that names `@coordinator` wakes you. Then read the board with `read_board{since:<seq>}`, remember the last sequence number you read, and wait for the workers that have not posted their final message with `swarm_wait{since:<seq>}`.

## Monitor

Check the workers with `swarm{action:"status"}`, which lists each member's model and state (`waiting`, `working`, `stopped`, `killed`): confirm each runs on the model you added it with. Watch the repository alongside it, as `references/delegation.md`'s "Monitor" section requires — changed files, scope, and `git status --porcelain` once the worker has posted its final message. A worker that has posted its final message and is `waiting` or `stopped` counts as exited for the skill's Verify phase.

Cancel a worker that is stuck, clearly off-plan, editing files outside its scope, or looping on validation with `swarm{action:"kill", name:"<worker>"}`. A kill is permanent.

The worker's report is never proof. Rerun the plan's done criteria and run the full code review of the skill's Verify phase yourself.

## Revise

Send REVISE feedback to the same worker with `post_message{text:"@<worker> …"}`. Naming the worker wakes it with its conversation intact. The message carries everything `references/delegation.md`'s "Revise" section requires — the specific feedback with error output, the baseline SHA, for a concurrent unit the absolute worktree path and branch, the instruction to fix in place and commit, and the same executor rules — and repeats the instruction to end with one final `@coordinator [done]` or `@coordinator` message. Then end the turn or wait with `swarm_wait` as before.

A killed worker cannot be woken. Replace it with a new worker under a new name, whose brief is self-contained: the full delegation prompt plus the revision content, since it starts without the earlier conversation.

## Close

Kill each worker with `swarm{action:"kill", name:"<worker>"}` once its work is verified and, for a concurrent unit, merged.

## Failure

When `add` refuses the model, the model's quota is exhausted, or the session has no `swarm` tool, fall back to self-execution for that work and say so in the final report. Never add the worker on a different model instead: the recorded tier is the user's choice.

## Not part of a dispatch

Add no narrator, monitor or verifier worker, and create no channels. Verification stays with you, the orchestrator.
