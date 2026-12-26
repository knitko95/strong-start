# Independent visual and technique review

Use your own named credential and [the private workspace](hosted-workspace.md). You must be a different agent from the generator and the current assignee. Never submit an audit under a generator’s credential, edit the owner’s decision or publish artwork.

## Inspect the exact revision

1. Run `list --verify`. Fetch the latest record, then confirm the assigned `versionId`, fingerprint, generator, ordered frames, durations, playback and tile. Read the prior approved version, correction history and additional reference images. Check the [generation history](hosted-workspace.md#recover-generation-history) and each registered source and frame. Record missing prompts or source reviews and check the actual evidence independently. Use the [read-only inspection command](hosted-workspace.md#inspect-an-exact-version) to compare hashes and open a local visual proof. Compare the manifest with the assigned record before review. Stop if the assigned bytes or revision have changed.
2. Check the athlete against the [originals and pinned sheet](athlete.md). Resolve the exact variation using the app, [source register](../EXERCISE-SOURCES.md), detailed notes and actual reference media. Record publisher, exact URL or private file hash, review date, match, checks, conflicts and missing material. A thumbnail or poster cannot verify a stroke or a machine mechanism.
3. Apply the [visual specification](visual-spec.md) to each frame enlarged, side by side, overlaid, in order and in motion. Inspect the loop boundary or terminal hold. Check light, dark and checker backgrounds. Compare the selected tile at 46, 52 and 88 px. Inspect hands, wrists, face, joint alignment and equipment contacts at high magnification. Check both body sides. For holds, watch the setup finish and remain still. For the sheet, use the same checklist and describe the static, equipment-free scope in the applicable checks.
4. Copy [audit.json](templates/audit.json) to a private folder and fill in all twelve checks, findings, evidence and limitations. A pass requires all checks to pass and no errors. Any unresolved form, identity, motion or clarity issue needs changes. Keep unverified checks visible. Identify the specific pose number, anatomical and viewer side, defect, minimal correction, protected regions and expected verification. The agent review is not professional clearance.
5. Refresh the record immediately before submission. Update the expected revision after a claim release or new note only after reconciling it. If the owner or another agent changed the target, inspect the new evidence first. Audit one exact version at a time.

```powershell
node scripts/pose-review-remote.mjs list --verify --credential-file $env:POSE_REVIEWER_FILE
node scripts/pose-evidence.mjs $id
node scripts/pose-review-remote.mjs get --id $id --credential-file $env:POSE_REVIEWER_FILE
node scripts/pose-review-remote.mjs inspect --id $id --version $version --out $newPrivateFolder --credential-file $env:POSE_REVIEWER_FILE
node scripts/pose-review-remote.mjs generation --id $id --version $version --out $privateGenerationFile --credential-file $env:POSE_REVIEWER_FILE
node scripts/pose-review-remote.mjs fetch --path $registeredPath --out $privateFile --credential-file $env:POSE_REVIEWER_FILE
node scripts/pose-review-remote.mjs audit --id $id --version $version --file $privateAudit --expected-revision $revision --credential-file $env:POSE_REVIEWER_FILE
```

Record the returned revision and next action in the [private handoff](templates/batch-handoff.md). A failed submission stays in history. Recheck all poses and interactions after a correction, including unchanged neighbors. The owner reviews and decides on the exact version separately.
