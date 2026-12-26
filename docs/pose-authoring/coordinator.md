# Coordinate and resume exercise artwork

Use [the hosted workspace](hosted-workspace.md), [AGENTS.md](../../AGENTS.md) and the private feedback tracker. Check the current worktree and dev/main difference before editing. Keep personal details and private tracker links out of the public repository.

## Reconcile

Run [the four preflight commands](astra.md#first-checkpoint). The inventory evaluates the app before boot using synthetic data. The private check reads the hosted records twice, once per credential. It requires different unexpired identities and the same record revisions in both responses. No records are created or claimed by these commands.

Read each row’s independent fields. `integrated` describes the public catalogue. `matchedPublicVersion` compares frame or source hashes in order, playback, timing and any explicitly recorded preview. Legacy versions may lack tile metadata. `approvedVersion` may refer to an earlier version. Owner decisions, outstanding corrections and independent audits can differ from the latest candidate. A source checksum change calls for rechecking the queued artwork against the app.

The `generationRecord` field locates the latest version in the private manifest. It distinguishes `hosted`, `imported`, `not-recorded` and `conflict`. Counts cover current versions, including the sheet once it exists. Check [the actual generation file](hosted-workspace.md#recover-generation-history) and confirm which fields are present before editing or auditing. Older approval imports can lack a prompt or a source review.

The five `coverage` totals count each movement once. Read them separately from the latest review status. Items with no version or demo can still have a claim, an open question or missing form evidence. The number of movements never predicts a frame count. `integratedWithDifferentApproval` flags public demos requiring comparison with an approved version. The broader `approvedWithoutPublicMatch` also counts approvals with an outstanding correction. Check the exact record before planning work.

Run `node scripts/pose-evidence.mjs --check` to check indexing, then use an individual ID for the actual sources. Check the [dated comparisons](evidence-2026-12-26.md) and later source updates. Where a variation is unresolved, record the exception and continue with other eligible movements.

| Current record | Next action |
| --- | --- |
| Unmatched ID or changed name | Reconcile the source ID, variation and equipment before assigning. Preserve history. |
| Claimed | Inspect the worker and batch. Resume only the authorized assignment. Resolve abandoned claims in the private tracker. Claims outlive credentials. |
| Correction | Fetch the exact requested version and feedback. Protect unchanged parts and register a new candidate. |
| Needs audit | Give the exact version, references and fingerprint to a separate reviewer. |
| Owner review | Keep the candidate available in the dashboard. Advance other authorized work. |
| Approved | Verify what was approved and what is integrated. Keep approved media intact pending separate integration instructions. |
| Integrated | Preserve the artwork. Reconcile missing history separately. A newer correction or unfinished revision can still require work. |
| Check variation | Resolve the named evidence or equipment issue first. Record the decision and its sources. |
| Missing or queued | Check the current record and evidence, then claim the current revision if assigned. A new ID starts at 0. |

## Pilot and continuation

- Create the [reference sheet](athlete.md) privately. Use exactly the same sheet revision for the [six exercises](pilot.md). Keep the private pilot list with exact IDs and fingerprints. Skip busy, complete or unresolved examples. Preserve each test category if a substitute is necessary. Recheck equipment and technique before substitution.
- Provide each generator the precise variation, equipment, fixed and moving areas, approved references, prior corrections, source register and verified writable locations. Give the auditor the exact version, fingerprint, all frames and evidence. Require a separate agent and identity. Never treat a technical pass as form clearance.
- After independent checks, present the sheet, six loops or holds, every pose and the tile on light and dark backgrounds. Pause for explicit owner approval of the standard. Record the decision, exact versions and any requests privately. A correction invalidates the affected submission’s readiness for this checkpoint.
- After approval, work continuously in manageable groups. Start with requested corrections and existing candidates to avoid duplicates, then fill remaining gaps by movement and equipment. Use the pinned reference every time. Keep a separate exception list for unresolved movements and continue elsewhere. The owner may review individual records asynchronously.
- Finish each group with a fresh private reconciliation. Never mark a movement complete because another exercise looks similar. If a new app movement appears, update the [movement map](integration.md) before resuming.

## Interruption or transfer

Save a [private checkpoint](templates/batch-handoff.md) after each meaningful state change. Keep the current checkpoint pointer in the private tracker. Upload an immutable copy with `pose-review-remote.mjs upload` and record its returned path and hash. Record what to do next, even when the choice is to wait for review.

Read the hosted record again after a timeout. An uploaded file may exist without a candidate. Resubmitting the same bytes and brief resumes an interrupted upload. An already registered fingerprint is reported without a new revision. For stale revisions, compare the refreshed history, owner notes and references before proceeding. Retain abandoned private assets and original evidence. A correction, owner decision or competing claim always takes priority over a stale handoff.
