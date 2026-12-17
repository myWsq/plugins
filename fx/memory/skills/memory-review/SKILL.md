---
name: memory-review
description: "Review and prune shared memory: find stale, duplicate, contradictory or misplaced memories, propose merges and repair indexes after manual edits."
---

# Review shared memory

Load $memory-manage for the helper protocol, scope and consent rules. Use only the active project and personal scopes. Never scan other projects, private agent directories, transcripts or history.

1. List topics in the requested scope (default: project). Check for overlapping global preferences. Read the topics involved in each suspected conflict, not every topic by default. An empty scope needs no changes.
2. Summarize proposed changes by scope: keep, replace, merge, forget or promote. Explain the evidence. Do not discard a fact just because it is old or a narrower exception differs from a general preference. Flag uncertain facts for the user to resolve.
3. Unless the user already specified the exact changes, wait for approval of the proposed changes. Ask separately about inferred global preferences. A cancelled review writes nothing.
4. Apply only approved changes using the manage protocol. Write and verify the replacement before removing redundant copies. Stop on a conflict and report any partial progress. For a requested index repair, refresh only the named scope from the topic files.
5. List the resulting topics to verify the changes. Summarize what changed and what is unresolved. Explain that forgotten versions remain in local Git history.
