# Add a movement or replace approved artwork

Read [AGENTS.md](../../AGENTS.md) first. Keep the private queue and [Astra handoff](astra.md) separate from the public app. Adding a movement to the exercise catalogue, integrating a specific version and releasing to production each need the corresponding owner authorization. A pilot sign-off permits continued generation only.

## Map a new movement

1. Check the entire [coverage report](coverage.md), including equipment variants, alternate sides, guided intervals, easier choices and workout-only labels. Compare the actual instructions, hand position, support, range and equipment. Reuse an ID only for the same movement. Preserve all saved exercise names and IDs. Never route by a word such as “row”.
2. For an authorized new exercise, update the relevant data in `index.html`. Standard strength IDs are derived from names. For another variant or a workout-only label, check the explicit pose lookup in the app and its extraction in [pose-inventory.mjs](../../scripts/lib/pose-inventory.mjs). Add a distinct stable ID if needed. Record unresolved differences in `questions` and include a regression case in [test-pose-inventory.mjs](../../scripts/test-pose-inventory.mjs).
3. Record dated evidence for this exact variation in the [source register](../EXERCISE-SOURCES.md) and appropriate detailed notes. Keep the earlier evidence. Regenerate with `node scripts/pose-inventory.mjs --write`, inspect both generated files and run `node scripts/pose-inventory.mjs`. Run `node scripts/pose-evidence.mjs --check` and inspect the new ID individually. Add a row keyed by its artwork ID to the register or index the dated comparison in [the evidence lookup](../../scripts/pose-evidence.mjs). Review every changed source hash. An existing demo needs another variation check if its instructions or equipment changed.
4. Test the app and publish the updated development review catalogue through the usual development workflow. Verify the ID and name against the actual hosted record before claiming. Reconcile the private queue and address any conflicts using the [coordinator guide](coordinator.md). Reuse existing approved work where appropriate. Follow the [generator](generator.md) and [independent audit](auditor.md) steps for new or corrected artwork.

## Integrate one authorized version

1. Re-read the private record immediately before integration. Verify the exact ID, version, fingerprint, independent passed audit, owner decision and integration scope. Check newer notes and outstanding corrections. Keep the previous approved files, review evidence and prompts in the private archive. A new pose, different playback or different tile needs its own review. Keep the athlete sheet, private filenames, credentials, feedback and other drafts out of the app and Git.
2. Retrieve the ordered files and verify every SHA-256. Prefer reviewed transparent WebP bytes. If conversion is necessary, use a lossless transparent WebP, verify decoded pixels and compare the complete playback and tile. Any visual change needs renewed review. Save each public file under `exercise-guides/poses/assets/ID-INDEX.HASH12.webp`. Use the first twelve hexadecimal characters of the **public file** SHA-256. Reuse an identical file for repeated frames.
3. In `exercise-guides/poses/catalogue.v1.json` keep each movement in exactly one of `exercises` or `sequences`. Keep existing keys stable. Use the mapped name, `review` value `owner-approved`, the existing environment list, explicit `playback`, `timingMs` array and `preview.frame` from the reviewed version. For each ordered frame record the relative `asset`, `bytes`, `width`, `height`, full public `sha256` and the original reviewed frame hash in `sourceSha256`. Preserve identical canvas dimensions. Update the catalogue revision. Publishing the development branch leaves the live build unchanged.
4. Run the tile commands below using Playwright with Chrome installed. They compute alpha bounds and derive one small still from the selected pose. Inspect at all [preview sizes](../EXERCISE-PREVIEWS.md). Remove only obsolete public derivatives and assets whose paths are no longer referenced by any current entry or the frozen review seed. Keep the original seed, briefs and their referenced images unchanged.
5. Run the following checks, plus the affected workout, review, accessibility and offline flows in [the handoff checklist](README.md). Use a local development server for browser checks. Verify exact frame order, timing, hold, tile and reduced motion in both views. Inspect the changed variation at phone size.

```powershell
node scripts/build-pose-tiles.cjs $id
node scripts/build-pose-tiles.cjs --check $id
node scripts/pose-inventory.mjs --write
node scripts/build-dev.mjs
node scripts/build-production.mjs
node scripts/test-exercise-guides.cjs http://127.0.0.1:8731/
node scripts/test-pose-browser.cjs http://127.0.0.1:8731/
node scripts/test-pose-parity.cjs http://127.0.0.1:8731/
node scripts/test-pose-offline.cjs
git diff --check
```

6. Inspect the complete diff. Test the exact commit on [development](https://dev.strongstart.app/), repeat read-only reconciliation and verify the approved version matches the integrated frames, timing, mode and tile. Record the tested version and outstanding issues privately. Coordinate any publication pointers through the authorized owner workflow. Stop before a live release until the owner explicitly approves the tested scope.
