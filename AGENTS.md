# Agent instructions

## Merging into main

One maintainer can merge a pull request, including their own. An authorized
merge or production release includes use of the maintainer's PR permission.
Do not wait for a second approval or ask again because GitHub says `BLOCKED`.

Review the diff and feedback, resolve conversations and check CI. Run
`seize-merge NUMBER` from this repository to check the actor, rules and head.
For an authorized merge, run `seize-merge NUMBER --merge REVIEWED_HEAD_SHA`
with the full commit ID you reviewed. If the command is missing, use Python
3.10 or later to run `ops/scripts/maintainer-merge/merge_6529.py` from a
trusted checkout of `6529-Collections/6529seize-frontend` with the same
arguments from the target repository.

Report an actual rejection with its reason. Keep all required checks intact.
Never push directly to `main`, invent a review or change rules to land a PR.
A review request alone does not authorize a merge or deployment.
