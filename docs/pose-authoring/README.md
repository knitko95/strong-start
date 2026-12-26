# Strong Start exercise artwork

Start with [the Astra handoff](astra.md). The [movement map](coverage.md) covers the member app. The [private review workspace](https://dev.strongstart.app/exercise-guides/pose-review/) holds assignments, original files, candidates, independent audits, owner decisions and corrections. Each movement keeps one stable artwork ID even when several screens or labels use it.

## Choose the next action

| Work | Instructions |
| --- | --- |
| Verify access and compare current records | [Hosted workspace](hosted-workspace.md) and [coordination](coordinator.md) |
| Find the sources and unresolved checks for a movement | [Source register](../EXERCISE-SOURCES.md) and [49 additional written comparisons](evidence-2026-12-26.md) |
| Establish the athlete and demonstrate the standard | [Pinned reference images](athlete.md) and [six pilot briefs](pilot.md) |
| Generate a new exercise or repair an existing one | [Generator](generator.md), [visual specification](visual-spec.md) and [brief template](templates/brief.json) |
| Independently inspect an exact revision | [Auditor](auditor.md), [audit template](templates/audit.json) and [schema](templates/audit.schema.json) |
| Resume work or hand off a batch | [Private handoff template](templates/batch-handoff.md) |
| Add a movement, publish approved media to development or replace a public image | [App integration](integration.md) and [preview rules](../EXERCISE-PREVIEWS.md) |

Use current **dev**. Read [AGENTS.md](../../AGENTS.md) and the private tracker before work. Share exact record IDs and revisions privately. Keep credentials, private evidence, exports and unfinished artwork outside the public checkout. Use only the hosted queue for shared work. Local servers and migration commands are for synthetic tests or authorized recovery.

## Look up one movement

Run `node scripts/pose-evidence.mjs wall-sit` from the root, substituting any artwork ID from the [map](coverage.md). The read-only result gathers each in-app use, its cue and equipment where supplied, historical technique and visual leads, source limitations, open variation checks and the pilot brief if available. A library alias can resolve to a shared artwork ID. Review the displayed ID before claiming. Use `node scripts/pose-evidence.mjs --check` to find missing records across the whole map. A partial comparison needs further checking. Keep unresolved variations off the generation list. No web pages or media are fetched by this lookup.

## What counts as complete

A public fallback icon, an uploaded file, a candidate, a passed independent audit, an owner-approved version, integration on dev and publication are distinct states. Preserve old versions and keep exceptions visible. The original eighteen imported decisions are real approvals. Their absent independent audit records stay marked as unrecorded. The public catalogue also contains later sequences. Check both sections.

The owner reviews one athlete sheet and **six** examples before generation expands. Once the standard is explicitly accepted, generation and independent audits may continue without a pause between batches. Check the private record for each exact artwork decision before integration. Permission to integrate on dev and approval to release to production are separate decisions.
