# Generate or repair one demonstration

Use [the hosted workspace](hosted-workspace.md) with the assigned generator credential. Use only the named artwork ID from [coverage](coverage.md) or the dedicated [reference sheet](athlete.md). No live queue belongs on disk in this checkout.

## Read the actual assignment

Run the [access checks](astra.md#first-checkpoint) and fetch the current record. A missing record starts at revision zero only after the coordinator confirms the ID is absent from the hosted state. For an existing record, inspect the latest and last approved versions, review notes, references and prior failures. Read the entire app cue, how-to text, relevant technique and visual evidence entries, and the [source register](../EXERCISE-SOURCES.md). Check the exact variation and actual equipment. Record unresolved conflicts and defer that exercise when a material fact is uncertain.

```powershell
node scripts/pose-evidence.mjs $id
node scripts/pose-review-remote.mjs get --id $id --credential-file $env:POSE_GENERATOR_FILE
node scripts/pose-review-remote.mjs claim --id $id --batch $batch --expected-revision $revision --credential-file $env:POSE_GENERATOR_FILE
```

If the record is absent, the initial get returns 404. Confirm its absence in the current reconciliation report before claiming revision zero. Use the returned revision for the next operation. If you already own an active claim, resume from that record. A different worker’s claim must be respected.

## Make the frames

1. Copy [brief.json](templates/brief.json) to a private working folder and fill every field. Pin the athlete sheet ID, fingerprint and file hash. Keep the three [approved originals](athlete.md) as direct image references. Describe the exact stance, contact points, camera, framing and light. List the fixed regions, intended motion and checks for every pose.
2. Read [the visual specification](visual-spec.md). Use the image generation or editing tool with the actual reference images. Start from the most informative full pose. Keep that pose as an additional reference for subsequent poses. Preserve the same canvas, camera and equipment. Use the original base file again for a return to an identical position. Never flip the whole picture to represent a side change.
3. Preserve prompts, unmodified outputs, failed attempts, version history, per-frame masters, any alignment work, reviewer crops and source checks privately. Upload supporting files with `upload --file PRIVATE_FILE`. Cite the returned path and SHA-256 in the generation record. The candidate command uploads the final ordered frame files itself. Use ordinary PNG or WebP, true alpha and identical dimensions, at most 8192 px per axis and 25 MB per file. Prefer a practical mobile canvas. Keep landscape poses wide enough to retain hands, feet and equipment.
4. Set `playback` to `still` for one frame, `loop` for repeated movement or `hold` for a sequence that stops. Use 1 to 24 ordered files. Set `timingMs` to one integer per frame between 100 and 3000 ms. Most pairs use 900 ms each. Set `preview.frame` to the zero-based recognizable pose. A hold requires its final pose. Frame order, durations, playback and tile participate in the version fingerprint.
5. Inspect the result in order, at 100% and close up, overlaid, alternating, on light and dark surfaces, and at 46, 52 and 88 px. Check reduced motion. Resolve defects before sending it for independent review.

```powershell
node scripts/pose-review-remote.mjs upload --file $sourceFile --credential-file $env:POSE_GENERATOR_FILE
node scripts/pose-review-remote.mjs candidate --id $id --frames $frame0 $frame1 --brief $privateBrief --expected-revision $revision --credential-file $env:POSE_GENERATOR_FILE
```

Pass only the first file for a still. Append additional files in order before `--brief` for longer sequences. Report the returned version ID, fingerprint and new revision privately. Send the independent agent the exact version and the [auditor checklist](auditor.md). Once the handoff is safely recorded, release only the generator’s own claim using the current revision.

```powershell
node scripts/pose-review-remote.mjs release --id $id --expected-revision $revision --credential-file $env:POSE_GENERATOR_FILE
```

## Correct a single pose

Run the [read-only inspection command](hosted-workspace.md#inspect-an-exact-version) to retrieve and verify each frame before editing. Use [generation history](hosted-workspace.md#recover-generation-history) with the same ID and version to locate both hosted and imported prompt files. Verify `hasSourceReview` and retrieve any supporting files by their registered paths. If a legacy item lacks its generation record, record the gap and use the documented source and exact images. Read the current correction and any newer attached guidance. Identify the athlete’s side and the viewer’s side.

For example, to correct the wrist in pose 2 of a four-pose sequence, preserve files 0, 2 and 3 byte for byte. Edit only the affected part of file 1 and its necessary contact area. Preserve camera, hand orientation, fixed regions and shadows. Inspect the revised contact at enlarged scale and both transitions around it. Record the parent fingerprint, change request, protected regions and acceptance evidence. Submit the full ordered sequence under its current claim. A tile-only or timing-only correction also requires a new submission and fresh independent review. Never overwrite a previous candidate or carry its approval forward.
