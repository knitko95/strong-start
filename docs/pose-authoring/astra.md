# Start here · GPT 6.3 Astra Persistent

Use this prompt in a fresh session on the current development checkout. Supply only the paths of the two owner-issued credential files, never their contents. The model and mode are a requested handoff destination. No unattended generation job starts when this document is opened.

## Starting prompt

> Prepare Strong Start’s remaining exercise demonstrations. Read AGENTS.md and docs/pose-authoring/README.md first. Work from current dev. Use the private hosted review queue, the separate generator and independent reviewer credentials, and the existing tracker claim. Keep private files outside the repository. Never use the owner’s browser session. Never grant account roles, change workout data, or publish artwork as part of generation.
>
> Run the public inventory and both read-only access checks. Reconcile the entire private queue. Respect assignments and exact approved versions. Resume previously started work before creating another candidate. Check current revisions again before every write.
>
> Create the private reference sheet from the three pinned original athlete images in athlete.md. Review it alongside six varied exercises from pilot.md, after verifying the actual movement, equipment, source limitations and availability of each exercise. If a proposed exercise is busy, complete or unresolved, document an equivalent eligible substitution. Keep the pilot at six.
>
> Use realistic transparent photography of the same adult athlete. Preserve the camera and everything that should stay fixed. Use one clear still for a simple hold, a setup that stops for other holds, two poses for most repetitions and as many ordered phases as needed to explain a complex movement. Check the demonstration and its chosen tile, hands, anatomy, balance, equipment contact, fixed regions and changed regions. Keep all prompts, evidence and original files privately.
>
> Have a different agent perform the independent visual and technique audit against each exact version and fingerprint. The generator cannot sign its own audit. Fix failures with new revisions. Show the owner the sheet, six demonstrations, all individual poses, selected tiles, evidence gaps and audit results. Pause for the owner’s explicit approval of the standard. Preserve any corrections and repeat the affected audits.
>
> After that approval, continue independently through the entire movement map, including warm-ups, stretches, substitutions, alternate equipment, light and rest days, recovery and cardio. Keep unresolved items visible and move to other eligible work. Never infer individual artwork approval, integration authorization or production approval from the pilot. Maintain a private handoff with the last completed version, next action and remaining gaps. Do not report full coverage while any mapped variation lacks verified approved artwork.

## First checkpoint

Run from the repository root in PowerShell. Set the three environment variables to absolute private paths. The output JSON must be a new file.

```powershell
node scripts/pose-inventory.mjs
node scripts/pose-review-remote.mjs list --verify --credential-file $env:POSE_GENERATOR_FILE
node scripts/pose-review-remote.mjs list --verify --credential-file $env:POSE_REVIEWER_FILE
node scripts/pose-reconcile.mjs --generator-file $env:POSE_GENERATOR_FILE --reviewer-file $env:POSE_REVIEWER_FILE --out $env:POSE_PROGRESS_FILE
```

Check both identities and expiry dates. The signed-in owner issues replacements if a credential has expired. A fresh queue read supersedes the report. The report contains a private assignment snapshot, never a writable queue.

1. Run `node scripts/pose-evidence.mjs --check` to confirm all current movements have source records. Read the individual evidence for each assignment. Find the separate `reference` record and the six `pilot` rows. Inspect `unmatched` and any `name-conflict` before assigning work.
2. Read [the coordinator checklist](coordinator.md), then [athlete.md](athlete.md) and [pilot.md](pilot.md). The sheet and each exercise have their own exact review history.
3. If a revision was already submitted, fetch it, its generation record and the corrections. Continue from the last verified state. The [generator](generator.md) and [auditor](auditor.md) instructions explain the different credentials and outputs.
4. If pilot approval has already been recorded privately, verify that the sheet and six approved fingerprints match the checkpoint. Resume the larger batch from the [private handoff](templates/batch-handoff.md).
5. When reporting progress, separate remaining unique artwork, library rows with tiles, work awaiting audit, owner corrections, claimed records, exact approvals, app integration and production publication. Never include secrets or personal information.
