# Strong Start architecture and operations

## Private exercise authoring on development — November 16, 2026

The development Worker adds a private authoring API with D1 revision-checked records/history and immutable private R2 objects. Browser owner sign-in uses verified Google identities from development Auth and an independent allowlist; no app staff roles change. Named agent credentials can generate/audit but cannot make owner decisions. Private images/sources require authentication. The public review seed and workout runtime remain separate. Production does not import or bind the authoring backend. See [operations, remote agents and recovery](pose-authoring/hosted-workspace.md).

## Shared display preferences and policy pages — November 15, 2026

`theme.css` contains the shared app/policy color and typography tokens. `appearance.js` restores a two-field `{theme,color}` local display cache before CSS paints. The app refreshes it from its current settings during rendering; coach previews apply their appearance without persisting it. This cache is separate from account/plan/history storage and does not change the state schema, storage key or sync protocol.

The cache key is `strongstart_appearance_v1` at the two canonical production roots, `dev_strongstart_appearance_v1` for testing, and `dev2_demo_strongstart_appearance_v1` for the local demo. Canonical detection uses the script's root directory, matching the app and legacy Pages installation. Development builds force the testing/demo choice even if served at a production hostname. No account identifiers, full settings, profiles or workouts are copied into this cache. Policy pages read this key only, never IndexedDB or the app-state cache. Missing, corrupt or denied preference storage falls back to Blush/system mode.

`policy.css` supplies the policy reading layout and app branding. Policy pages include no Auth, account, history or analytics scripts. Same-origin display-cache changes and page restoration update their appearance. Back links can use browser history when the referrer is the app root; ordinary `./` links work for direct visits and other cases. Public theme assets are packaged by both builds and included in the offline shell. Existing policy copy and dates are unchanged.

## Development linked sign-ins — November 15, 2026

Development adds Apple OAuth and a Sign-in methods sheet using Supabase
`getUser()`, `linkIdentity()` and `unlinkIdentity()`. Provider availability comes
from public Auth settings. The existing Auth user ID remains the data owner;
no plans, logs, role memberships or separate accounts are merged. Connect flushes
pending saves before redirecting and uses an environment-prefixed sessionStorage
marker to verify the returning user ID before normal account initialization.
Same-user Auth refreshes update identities without resetting workout state;
account changes clear cached access/role flags before access checks. Google
disconnect is blocked for staff, the last usable method is retained, and coach
preview cannot manage identities. No database migration or permission changes.
See [setup, boundaries and limits](APPLE-SIGN-IN-2026-11-15.md). Production UI is
unchanged; Apple credentials and manual linking still require development setup.

## Incremental sync and IndexedDB on dev — November 15, 2026

This dev candidate replaces routine full-history transfers with
`read_account_changes(p_since,p_after,p_expected)` and
`commit_account_changes(p_revision,p_state,p_upserts,p_deletes,p_apply_coach)`.
Workouts and deletion markers carry `sync_revision`, indexed by account and
revision. Initial downloads use pages of at most 250 records; later downloads
request changes since the persisted baseline revision. Writes between pages
cause the incomplete download to be discarded and retried. Upload transactions
contain at most 250 changed workouts and 250 explicit deletion IDs. Missing rows
never mean deletion. State remains a whole-document save. Revision checks,
profile locks, approval, tombstones, conflict recovery and coach draft deferral
remain. Legacy snapshot RPCs remain compatible: triggers tag changed rows and
skip unchanged legacy upserts. No client write grants or roles expand.

`DeviceStore` names its IndexedDB database from the environment/variant's
existing storage key plus `_indexed`. Local, baseline and conflict/recovery
workouts are individual records. Changed records and metadata commit together;
unchanged workouts are not rewritten. A generation check rejects stale writers
in other tabs. `persistLocal()` starts saving immediately; `flushDevice()`
drains queued writes before sync acknowledgement or conflict replacement.
Pending writes and storage failures have distinct statuses. Coach preview never
persists or uploads. Boot awaits storage before account initialization.

Legacy `{state,logs,sync}` browser saves migrate without changing IDs, state
version or ownership. The legacy copy is removed only after IndexedDB commits;
failed migration keeps it. A second legacy copy from an older tab is preserved
and reopening offers a complete recovery download and explicit continuation with
the current IndexedDB copy. The older raw JSON is archived transactionally in
owner-scoped `meta` entries before its unchanged localStorage value is removed.
Both IndexedDB generation and legacy raw-value checks reject intervening writes.
The download includes complete local workouts and all five storage collections,
including pending, baseline, conflict and staged records; it is not the visible
history page. Archived older copies remain downloadable from Backups for the
current owner. Sign-out/deletion and owner replacement clear private archives.
Routine saves no longer remove a legacy copy. Only a completed legacy import or
explicit archival retires the matching old value. An interrupted migration keeps
the old copy and may require explicit recovery on the next boot.
Sign-out/deletion clear records and retain a generation marker against stale
tabs. Without IndexedDB the app retains its limited localStorage fallback. A
failed IndexedDB read stops boot instead of saving defaults over existing data.

The initial incremental-sync release loaded all history into memory. The paged
history candidate below supersedes that limitation. First import/download still
scales with full history, streamed to the offline disk cache. No history retention
or tombstone pruning is introduced. See the [original verification](INCREMENTAL-SYNC-2026-11-15.md)
and [paged-history verification](PAGED-HISTORY-2026-11-15.md).

## Paged history and progress summaries on dev — November 15, 2026

`history-store.js` upgrades the same environment-scoped IndexedDB database to
version 2. Raw local/server baseline records stay on disk, alongside compact
per-session exercise facts, a pending-record queue and isolated incoming-sync
staging. Metadata retains the plan/draft, account identity, state baseline and
revision; it contains no full-history arrays. A normal boot loads a 30-session
page, plus a pinned draft record when necessary. Repeated offline completions
return to that bound after their writes become durable. Failed writes retain
live pending data for backup instead of evicting it.

History uses disk cursors for Older sessions / Latest sessions and exercise
history pages. Per-exercise counters and first-two/latest-three comparable
results produce the existing score. Two ordered passes over compact disk facts
calculate graphs, eligibility, experience/stall decisions and current-program
completion summaries without retaining the complete raw history. Graphs retain
at most 600 selected exact points per series; scores use all eligible results.
Equal-time records retain the original locale-aware ID ordering in calculation
windows. Edits/deletions rebuild summaries from disk, including old baselines;
pending summaries are shown as updating and plan/start actions await them.

Sync uses the existing development delta RPCs. Each incoming page (at most 250
records) is staged on disk, scoped to this download. Inconsistent paged snapshots
restart without publishing a cursor or replacing local edits. Applying the
complete snapshot, per-record three-way merges, tombstones and the new cursor is
one device transaction. Upload acknowledgements preserve edits made in flight.
Conflicting records and full recovery versions remain on disk. The legacy
localStorage and IndexedDB-v1 migrations preserve pending deletions, units,
conflicts, remote additions and unfinished sets, including interrupted migration.

Coach preview streams bounded reads into a separate disposable disk cache. It
never writes the coach's own cache or the member's account directly. The preview
cache is deleted on exit and at next boot after an interrupted session. Existing
RLS/approval and plan-update rules remain; no new database schema, RPC, grant or
role is introduced by pagination. The prior incremental-sync migration remains
required for a future approved production release.

Personal/recovery backups enumerate all disk records, overlay unsaved live edits
and download the existing JSON shape. Export assembles serialized JSON/Blob
parts, so an explicitly requested large backup can temporarily use memory
proportional to its file size. Restoring a pasted JSON backup similarly needs to
parse that input once. Neither operation silently backs up only the visible page.
Without IndexedDB, the existing localStorage/full-memory fallback remains.

## Exercise artwork authoring

`exercise-guides/pose-review/` is a standalone development dashboard, with a sanitized immutable seed derived from the eighteen approved pose pairs. The production packager excludes this dashboard. It does not use member Auth, Supabase, plan state, logs or account sync. The hosted page stores browser-local drafts and transfers version-specific decisions through bounded JSON imports/exports. Private notes are never included in build inputs.

`scripts/serve-pose-review.mjs` binds only to `127.0.0.1` and serves the same UI with an optional disk-backed workspace. It validates Host/Origin plus a session token for mutations; no general file API is exposed. `scripts/pose-review.mjs` is the local coordinator/agent CLI. Per-exercise locks and expected revisions reject stale writers. Registered frame fingerprints are immutable; candidate creation preserves the approved version and resets only the candidate's review. Audits record their target fingerprint and generator identity remains attached after claim release. Review imports preserve canonical assets, audit evidence and deployment pointers; owner decisions append history and never publish. Workspace assets are contained by real paths and verified against registered hashes when served. Filesystem operators remain trusted; these controls are not staff/account authorization.

Keep the private workspace under an ignored `output/pose-review-workspace` directory, never under static/runtime output. Local supplied references and generation records stay there. See [workflow and limits](pose-authoring/README.md). A browser draft is neither a shared review queue nor an authenticated owner decision until the coordinator reconciles it; release approval still follows AGENTS.md.

Local review-image uploads use the same Host/Origin/session-token and expected-revision checks. A bounded JSON request carries one PNG/JPEG/WebP image, label, guidance and the viewed version fingerprint. Original bytes are content-addressed under the exercise's private `references/` directory; optional `reviewReferences` metadata and a history event are added to the exercise record. Existing records remain compatible. Uploads preserve versions, audits, approvals and deployment pointers. Additional references apply across revisions and cannot be changed through review import. Export archives metadata only; image backup requires the private workspace directory. The hosted preview directs uploads to the local server and has no public image-upload endpoint.

## Development usage analytics

The dev build injects public ingestion configuration from
`POSTHOG_DEV_PROJECT_TOKEN` and `POSTHOG_DEV_HOST`. `analytics.js` sends explicit
allowlisted events via the PostHog ingestion API after browser-local opt-in.
Production and other preview variants remain disabled. Analytics lives outside
workout persistence and account sync; no database migrations or Auth changes.
See [contract, privacy boundaries and checks](ANALYTICS-2026-11-14.md).

## Dev2 local demo (November 14, 2026)

`scripts/build-preview.mjs dev2` enables the build-only `DEV2_DEMO_BUILD` flag. Regular dev, dev1 and production keep it false. Demo mode does not construct a Supabase client or adopt an existing Auth session. Boot seeds a synthetic member and generated gym plan only when its dedicated `dev2_demo_strongstart_state_v3` cache is empty. All app storage helpers use the `dev2_demo_` prefix; existing `dev_` caches and SDK tokens remain untouched. No schema changes, fake JWTs, shared credentials or staff roles are involved. Reset demo replaces only the local demo state. The usual save and workout flows persist locally without cloud delivery.

`node scripts/test-dev2-demo.cjs [URL]` verifies real startup, navigation, workout/reload/history/reset, old account-cache preservation and absence of backend requests at desktop and narrow phone widths. Run after a dev2 build; an optional hosted URL must serve that exact build. Physical-device behavior and real-account features are outside this demo check.

## Development character comparison

`exercise-guides/shared/characters.json` describes optional character geometry
and color textures independently of the accepted exercise library. The gallery
selector and separate `exercise-guides/character-lab.html` use the existing
renderer. The default anatomical character is unchanged. Selecting a model
preserves paused time, camera and the existing skeleton/equipment node matrices.
Model choice is page-session UI state and never enters profile or cloud state.
Candidate geometry is fitted to each accepted bind frame from its source inverse
binds; no animation, skeleton hierarchy or inverse bind is rewritten. Two fitted
geometries are cached, and the original body loads only when needed. Candidate
muscle highlighting is unavailable because the anatomical map is not validated
for that surface. See [the dated comparison](CHARACTER-COMPARISON-2026-11-13.md).

## Complete animation drafts on development

Today and Other workouts development-only still thumbnails call `StrongStartPoseDemos.hydratePreviews()`
after rendering the expanded plan. The public catalogue's explicit `preview.frame` and
pixel `preview.bounds` select and frame one approved still inside an 88px button. A bounded
24-image cache avoids re-decoding on rerender; detached rows cannot receive stale results.
This route never mounts a player or reads/writes account state. Missing/failed artwork
retains the neutral exercise-details button. Selection, bounds generation and validation
are documented in [Exercise previews](EXERCISE-PREVIEWS.md).

`renderWorkoutPlan()` shares numbered exercise rows and preparation dropdowns between
Today and the Other workouts preview. The latter opens expanded, retains guarded Reorder,
and starts/resumes only through its existing action. Collapse and section-open choices
are page UI state, with separate section keys for the preview; they never save member data.

`exercise-guides/shared-guides.js` owns the workout/modal media surfaces and
lazily imports one persistent renderer from `shared/player.js`. Moving its DOM
canvas between a workout and a swap/review sheet preserves the character,
skeleton and GPU resources. Closing a media sheet restores the prior workout
selection and its playback preference. Ordinary workout instructions continue
to cover/pause the inline player. Media code handles public assets only; it
does not read or write account/workout storage.

`shared/manifest.json` includes all 320 strength IDs and the named guide/cardio/
recovery set. Entries remain development-only. Earlier schema-1 scenes are
retained; new schema-2 scenes reference one shared schema-1 rig setup plus
compressed motion, appended equipment nodes and a shared role map. Attachments
name an existing bone or become scene roots. All channels target the final node
indices. The original character, two bind fits, inverse binds and 55 joint names
are retained. Geometry/materials, downloaded bytes and bounded decoded maps are
reused; the persistent public asset cache pins the current library/character.

`animation-authoring/` holds editable recipes, frozen original setups, region
fields and deterministic exporters. New shapes use five content-addressed unit
geometries, instanced with transforms. `check-all-exercise-animations.mjs` checks
coverage, transitive hashes, byte lengths, motion/timing, quaternion norms and
original-asset preservation during the development build. See the
[authoring workflow](../animation-authoring/README.md) and
[scope and verification limits](COMPLETE-EXERCISE-ANIMATIONS-2026-11-13.md).

Baseline review: November 11, 2026, production frontend commit `149f807bd8e67c7c95204157e07e33e1202763a7`. Environment operations below were updated after development setup at `2e4f071b7c4361cb387e5f14bfcbdd7ff76cd6b1`. Production database metadata came from `aybtxqsneywuqxzjwoek`; no production mutations were needed. Follow [AGENTS.md](../AGENTS.md) for the required dev-first workflow and explicit release approval.

## Runtime and deployment

### Approved pose-pair demos (development)

`exercise-guides/pose-guides.js` reads the public `poses/catalogue.v1.json` keyed by existing exercise IDs. The shared loader routes the 18 approved pairs to this image renderer before importing the 3D runtime, retaining 3D/text fallback on missing or failed images. Both lossless WebP frames decode before mounting; swaps use fixed geometry and 900ms timing without crossfade. Per-mount controllers cancel timers/listeners/observers on replacement and suspend for hidden/offscreen/covered views and reduced motion. No play/pause controls are rendered. A bounded four-pair memory cache and next-slot preloading avoid a whole-library download. The service worker cache-first rule covers only same-origin, query-free, content-addressed public pose WebP files after first use; images are not precached. Original approved PNG masters and pixel-exact conversion verification remain in the local approved-artwork archive. No account state, exercise IDs, persistence schema or permissions change.

The browser runs one HTML page with inline CSS/JavaScript. Rendering builds HTML strings and assigns them to `#app`, `#tabs`, and modal/timer containers. Delegated document click/input/change listeners dispatch using `data-action`. The browser has no bundler, frontend dependencies or router package. On dev, a small Cloudflare Worker handles authenticated app-feedback delivery; static assets remain separately packaged. Development has a small Node build and checked-in syntax/environment checks; these do not replace application-flow tests.

`index.html` loads Supabase JS v2 from jsDelivr's UMD path and fonts from Google Fonts. The SDK follows the v2 major rather than an exact patch. The manifest/mobile metadata provides standalone/Home Screen presentation. Development now includes the public-file service worker described below; it is separate from account sync. Legacy video/photo registries (`EX_PHOTOS`, `EX_MEDIA`) remain empty. The new versioned `exercise-guides/registry.v1.json` links eleven existing IDs to reviewed rose-top 3D demos, enabled in development only. Text instructions remain owned by the existing catalogue/`exHowTo()`. The isolated loader imports model-viewer and a hash/version-pinned GLB on demand, cleans up on modal replacement/close, and falls back to the unchanged written guide. No account state, persistence schema or permissions change. The small loader/CSS/registry join the offline shell; models and the viewer bundle are not precached. See [scope and verification](EXERCISE-GUIDES-2026-11-11.md).

The public repository includes `.nojekyll`; no local `.github/workflows` directory exists. GitHub reports a successful generated **pages build and deployment** workflow (`dynamic/pages/pages-build-deployment`) for the reviewed `main` SHA: [run 42969162454](https://github.com/knitko95/strong-start/actions/runs/42969162454). This verifies the deployment route; the exact Pages settings screen was not inspected. Local/remote `main` matched during review.

Production is [strongstart.app](https://strongstart.app/) from GitHub `main` through Cloudflare Workers Builds, with Supabase `aybtxqsneywuqxzjwoek`. Development is [dev.strongstart.app](https://dev.strongstart.app/) from `dev`, with Supabase `gvyfgqhgqnfmtoytqpeo`. Development Workers Builds watches only `dev`, builds from `hosting/cloudflare-dev`, and packages isolated `dist/` output. Production Workers Builds watches only `main`, builds from `hosting/cloudflare`, and packages `dist-production/`. Both use the same shared Worker routing/runtime settings and cache/security rules; development adds noindex. See [development hosting migration](DEV-WORKERS-2026-11-11.md). See [environment configuration and release procedure](ENVIRONMENTS.md).

All implementation and testing happens on dev first. Present the verified candidate, migration list, and limitations for the user's explicit release approval before pushing/merging to `main` or making production database/Auth/configuration changes. Approval of development work is not release approval. Supabase is separately managed; a Git push neither migrates nor rolls back the database. Rollbacks also require approval.

The current source uses production only at the exact live origin/path. Other origins/paths, including localhost, select development, with prefixed localStorage keys and a test manifest/banner. The development build forces development mode and removes production backend credentials from its output. `SITE_URL` uses the current origin/path for Google OAuth, email redirects, and invites. The test Google provider has its own OAuth client and hosted redirect; localhost redirects need their own test-project allow-list entries.

The published [domain transition](DOMAIN-TRANSITION-2026-11-11.md) adds exact-root production recognition for `strongstart.app`, retaining the GitHub Pages paths during transition. Development output always forces test mode. `hosting/cloudflare` builds Workers Static Assets from the public-only `dist-production` directory; build tooling has its own pinned dependencies, while the frontend remains a plain static app. The domain and Git build connection are configured in Cloudflare; production Auth URLs are configured separately in Supabase. The source configuration does not create these connections. Explicit HTML handling plus an internal root rewrite keeps index.html responses usable for offline caching.

## Source map

History uses `historyData()` and `historyProgress()` to read groups and scores from `PAGE.summary` across saved history, or derive them from `logs` in the legacy path. Before the selected area's four-workout score is ready, `historyTrend()` shows the most recently repeated comparable exercise in its own units, falling back to a single result. After qualification it uses the existing score series, including sampled points for long histories. The chart spaces observations by workout and the range input reads each displayed point's date and value. Selecting a point only updates the readout and marker. Scores and chart selections are never persisted. `histView`, `histArea`, `histQuery`, `histFilter` and `histExercise` are temporary UI state. History browsing remains available in read-only coach preview. See [score definitions and limits](HISTORY-PROGRESS-2026-11-12.md).

Mobile layout uses a device-width viewport with `viewport-fit=cover` and `touch-action:pan-y pinch-zoom` on the document and scrolling sheets. There is no maximum scale. The drag grip keeps its gesture handling. Safe-area insets protect all four edges; `--nav-height` shares the fixed tab bar's height and bottom clearance with document padding and the floating timer. Setup/focus views retain bottom safe-area padding while hiding navigation. Phone form fields have a 16px minimum font size to prevent focus auto zoom. Text sizes use the `:root` type scale (`--text-2xs` 11px through `--title-xl` 32px); only large display numbers (38px and above) and that zoom guard stay literal. Small all-caps labels share `--label-track` letter spacing. Nunito is loaded at 400/600/700/800 and Playfair Display at 500/600/700, so use those weights. Validate both narrow portrait and landscape layouts; browser emulation does not establish native iOS/Android safe-area or keyboard behavior.

Navigate by section/function names rather than depending on these approximate line anchors.

| Area | Entry points in `index.html` |
| --- | --- |
| Presentation | Top CSS; `COLORS`, `applyColor`, `bodySVG`, `musThumb` |
| Catalog/IDs | `LIB_RAW` (~544), `slugify`, `LIB`, `EX` (~872) |
| Equipment/limitations | `EQ_GROUPS`, `reqFor`, `hasEq`, `allowed`, `candidates` |
| Program structure | `TPL`, `DERIVED`, `SPLITS`, `SPLIT_DEFAULT`, `weekKeys` |
| Selection/timing | `generatePlan` (~1241), `ensurePlan`, `sessionSlots`, `fitSlots`, `finalize` |
| State | `defaults` (~1362), `loadLocal`, `persistLocal`, `save` |
| Progression | `target`, `suggestW`, `applyProgression` (~1501) |
| Accounts/access/sync | `initRemote`, `checkAccess1`, `onSignedIn`, `pushCloud`, `pullCloud` (~1583-1711) |
| Coach/invites/owner | `loadPeople`, `openPerson`, `coachSend`, `inviteCreate`, `acctSetDisabled`, `acctDelete` |
| Feedback | `FB`, `fbSend`, `hosting/feedback-worker.mjs`, `hosting/feedback-core.mjs` |
| Rendering | `render` (~2194), `renderToday`, `renderPlan`, `renderLibrary`, `renderHistory`, `renderSettings` |
| Setup | `SETUP_ORDER`, `setupSteps`, `applySetup`, `buildPlanFromSetup`, `setupAction` |
| Current workout UI | `renderPreview`, `renderFocus`, `fAction`, `renderGuide`, `gAction`, `cAction` |
| Timers | `startRest`, `tick`, guide timers, `warmClock`, `syncWake` |
| Compatibility | `migrate` (~3841) |
| Finish/events/boot | `finishWorkout` (~4042), event listeners, `boot` (~4266) |

`render()` routes the workout tab to `renderFocus`. The obsolete `renderWorkout` renderer and unreachable first-workout tour were removed during the dev UI cleanup. Some legacy event handlers remain; trace the active dispatcher before editing similarly named functions.

## Plan engine

The 320 pipe-delimited rows describe name, equipment codes, movement slots, plane, muscles, tier, mode, unilateral flag, and cue. Modes include loaded (`L`), bodyweight with added load (`B`), reps (`R`), timed (`T`), and power (`P`). IDs are name-derived slugs persisted throughout the app.

Equipment requirements are groups of alternatives: every group needs an available item. Selection combines equipment, experience, comfort, pain-area name filters, goals, jumps setting, equipment style, prior choices, and randomness. These are heuristic filters, not a clinical assessment. Preserve health wording/product decisions unless an approved change requires editing them.

`PAIN_CAUTION_ONLY` adds ID-based cautions to `painConflicts()` without changing the exclusion patterns in `painRe()` / `allowed()`. Cable and band pull-throughs remain eligible when lower-back discomfort is selected, while the existing library, how-to and swap surfaces show the lower-back caution. This distinction does not establish individual suitability; further policy research with a qualified physiotherapist remains pending.

Thirteen splits support two to five workouts weekly. Base `push`, `pull`, `legsA`, `legsB`, and `jump` slots combine into derived days. `fitSlots()` trims sets, pairs compatible supersets, reduces rests, and may remove smaller exercises to fit a time estimate. `finalize()` enforces shared-station rules. Optional post-lift cardio is outside the selected session length.

**Balanced plans (dev, owner decisions Dec 9, 2026).** `balFloors()` sets goal-aware weekly minimums for ten groups (build muscle 8 sets for chest, back, shoulders, quads, hamstrings, glutes and 4 for biceps, triceps, calves, core; lose weight, get stronger and athletic goals 6/3; feel healthier 4/2; focus groups +2). `balContrib()` counts a move's main muscle as a full set, supporting muscles as half, body-weight goal steps (`cfg.mv` with `cfg.custom`) at half, and core stability toward core for every goal except building muscle. After `newBlock()` / `buildPlanFromSetup()`, `balancePlan()` greedily applies the best single change from `balBest()` until no change helps: it swaps an accessory/isolation/core move (never a main lift, jump, body-weight goal or focus extra) for a move that mainly trains a group under its minimum, or adds one only when the workout's estimated minutes leave room; no change may drop another group under its minimum, and each change is rechecked with the real `sessionSlots()`. Results live in `state.block.bal = {sig, days:{key:{rep:{templatePk:'bx.N'}, add:['bx.N']}}}` with the chosen IDs in `state.block.plan['bx.N']`; `baseSlot()` treats `bx.` like `fx.`. Workouts someone edited (`state.custom`) are never changed. `balEnsure()` reruns the pass when `balSig()` (split, days, length, goals, focus, level, equipment, program number, body-weight goals, training style) changes; programs from before this change are marked `legacy` and keep their moves until the next program or setup change. Coach previews never rebalance.

`pairEasy()` (template workouts only) supersets two adjacent smaller moves when `ssCompete()` finds no shared muscles and `canSuperset()` allows the stations, even when there is time; isolation and core rests are 30 s (45 s for strength or athletic goals). In workouts the app builds, `bwInsert(...,app)` drops an isolation move whose main muscle matches the body-weight goal move (dips replace a triceps isolation).

Popups: `balReadyCheck()` opens **Your plan is ready** once after setup, a new program, **Make it N min** / **Add a day**, or a setup change, when `balShortList()` is not empty. `balEditCheck()` compares each edit (coach, or member in Edit plan) with the previous snapshot and opens **Heads up** when a group newly drops under its minimum: `balEditFixes()` proposes a swap (or an add when there is room) through `exAdd()`/`exRemove()`, **Undo the change** calls `coachUndo()`, and **Keep my change** closes. Release check: `scripts/test-plan-balance.cjs` (all splits × lengths × places × goals with seeded picks, plus both popups).

A started workout records its exercises, order, and pairings in `draft.shape` (`lockShape()`), and `dSlots()` rebuilds from that list. Sets, reps, and rest still follow Adjust, but a later re-fit cannot drop, add, or re-pair an exercise mid-workout; previously that could hide an exercise and leave its logged sets out of the saved workout. Reordering before the first set re-locks the new order. Drafts created before this change lock on their next logged set. The field is additive: no schema version change or migration.

Plans use six-week blocks. Progression lives per exercise ID in `state.ex`; targets use prior sets, rep ranges, experience, and easy/hard feedback. Equipment uses different load ladders/increments. Introductory weeks reduce sets, with an age-dependent extension for beginners. `finishWorkout()` counts checked positive-rep/seconds sets against per-slot `draft.planCounts` (plus any extra sets). Logs record `status`, `completed`, `planned`, `units`, and `updatedAt`. Partial sessions retain a paused draft and log ID; resume restores skipped/unfinished rows. Finishing replaces the same log. Per-exercise `progressBefore` snapshots and comparison with prior entries prevent double-applying progression on repeated saves. Complete sessions clear the draft. Weekly completion excludes partials and deduplicates workout keys; legacy logs remain complete because their original whole-session counts are unavailable. Coach activity totals count logged sessions, including partial effort.

Deliberate set edits update `draft.planCounts` to the retained rows, including any completed sets that cannot be removed. Skips preserve the requirement so resume restores unfinished work. Week-order reset uses a distinct action from exercise-order reset. Body-weight validation shares one parser and converted bounds across setup, profile edits, and weigh-ins; an invalid entry never clears the saved profile weight. These changes retain the existing JSON schema and need no database migration.

### Workout presentation on dev

The workout header uses `fTop()` with a single row containing the exercise/superset count, group segments and the top-right menu; the brand is omitted. Segments count `fGroups(slots)` so paired stations are not double-counted, and warm-up/cool-down labels retain the same compact header. Regular exercise Up next hints are rendered only for the last displayed set; paired sets omit the repeated footer guidance and use the timeline plus uniform Log set/Ready controls; completed-set edits retain Save changes. `workoutPath()` renders separate A/B stops with distinct DOM IDs from `fPathSetId()`, independent completion/selection/current markers, and a shared rest after each available pair. Card headings use matching Set 1A/1B labels; the separate A/B strip is removed. These DOM IDs are not saved state, so old drafts require no migration. `markWorkoutPathArrival()` tracks only the page-session cursor, adding a brief arrival highlight when the actual step changes; `setupWorkoutPath()` restores the prior rail scroll and smoothly centers the new stop. Initial load, editing-only rerenders and reduced-motion preferences suppress the effect. No transition data is persisted. Rest screens omit the repeated duration and View/edit sets control; path navigation remains the editing entry and preserves the running deadline. Paired rest headers retain the count without the Superset label. `workoutPath()` retains its existing step IDs, current/selected separation, set editing and rest actions; the visible path uses compact numbered set labels and SVG stopwatches without durations. The rest screen retains its countdown. `workoutSetHint()` supplies the identical optional hint to both layouts. A noninteractive, aria-hidden sizing base in `.rest-entry-slot` matches the entry label, field and wrapped hint geometry; the timer is overlaid upward from that slot’s bottom. This keeps timeline/button coordinates stable without changing timer logic or reducing input targets. Exercise/rest logging and their main actions share one panel. `fMoreSheet()` groups the existing actions without changing their handlers. During a workout, `exInfo()` shows the existing cue, warnings, form tips and muscle/equipment details in a compact disclosure sheet; the library guide is unchanged. The retained inline model pauses under sheets and resumes according to the user's playback choice. This is presentation only, with no state schema, database or sync change.

Today and Plan share `renderPlanExercises()` for exercise targets and Adjust/Swap controls. Today’s disclosure lives only in `ui.todayExercises`, preserves expansion during rerenders, and displays `dSlots()` for a paused draft so its locked exercises/substitutions stay visible. The member’s Start button uses the existing `fbegin` warm-up flow directly; resume and read-only coach guards are unchanged. No saved-data or database change.

Today derives its completed-day card from the latest non-partial current-block log whose `completedAt` (or legacy `date`) falls on the device's local day. A current draft takes priority; `workoutCompletion()` supplies its set counts and `todayResumeNext()` describes its saved phase/exercise or the first unfinished partial slot without moving the workout cursor. Rest-day guidance applies only to fixed schedules with no draft or completion today. After completion, the quieter next-workout button uses the existing preview action; rest-day early training retains `fbegin`. Exercise counts come from the same adapted/frozen slots as the disclosure. Unread coach messages now precede Other workouts and keep the same open/dismiss handlers. No new saved fields, schema, permissions or backend calls are introduced.

### Workout sequence on dev

`nextWorkoutKey()` follows the latest advancing completion in the current block and current workout order, across program-week boundaries. A completion advances only when its key matches the recommendation before saving. New completed logs add optional `orderAdvanced` and `completedAt`; legacy completed logs without these fields use their original completion status/date. Partial logs never advance. This supports repeat cycles without a second mutable cursor and derives the same recommendation after reload, sync, history deletion or backup restoration. A user-changed order uses the current successor of the last advancing completed workout; a different split ignores keys it does not contain. `restartblock` sets optional `block.sequenceResetAt` to exclude earlier completions while retaining history/progression. New blocks naturally start at the first key.

Weekday labels now describe planned attendance separately from numbered workouts. `nextTrainingDate()` suggests today if selected and no workout has been completed today, otherwise the next selected day; it does not restrict Start. Flexible plans retain the same sequence. Today, Plan, preview, initial plan review, Settings order and coach message context share the numbered/recommended order. The old warning assigning specific adjacent workouts to specific weekdays was removed because that mapping no longer holds.

`finishWorkout()` keeps a resumed partial's original history date/ID but records its actual completion timestamp and program week. Weekly progress continues to deduplicate completed workout keys and exclude partials; program duration/targets remain based on elapsed seven-day weeks. Existing state v6, storage keys, plans, drafts, weights and logs are preserved. These optional JSON fields need no schema/key reset or database migration; existing snapshot RPCs store full log JSON. See [scope and verification](WORKOUT-ORDER-2026-11-11.md).

## Local state and sync

The development muscle map shares curved SVG geometry with exercise thumbnails and how-to diagrams. `musclePicker()` uses the existing accessible modal host; its grouped buttons and diagram taps both call `selectMuscle()`. Selection stays in `ui.musSel` and does not call save or cloud functions. The chooser actions are allowed in read-only coach preview. Weekly set calculations and primary/secondary exercise mappings are unchanged; no saved-data or database migration is needed.

### Assigned-coach messaging on dev

`CM` owns account-scoped in-memory message summaries and unsent drafts, separate from `state` and workout drafts. `cmOpen`/`cmDraw` use the existing accessible modal host, inert background and focus restoration. The thread keeps the current tab/scroll/workout state and hides bottom navigation; visual-viewport sizing keeps the compact composer inside the visible overlay. Input grows to 120 pixels. A failed send retains its draft and request ID; unchanged retries are idempotent. Closing retains unsent text for that page session, while sign-out/deletion/account switching clears it and invalidates pending responses. Message drafts are not part of local backups or account sync.

For the iOS Home Screen keyboard, `cmLockPage` freezes only the background page and retains its scroll position and existing inline styles. The backdrop remains full-size; `cmViewport` positions the sheet inside it using the visual viewport and the backdrop's measured top, so a WebKit viewport pan is not applied twice. Keyboard-open layout uses the full available height and a small composer inset rather than the Home indicator safe-area padding. The bottom tabs use display:none while messaging. `cmClose` restores the prior body styles and scroll position. Keyboard geometry is covered by simulated viewport tests, not a physical iOS keyboard claim.

The page lock is applied before the dialog receives focus. `cmSettleViewport` positions it immediately, again over two animation frames, and after a short settling delay so opening does not depend on an input focus/keyboard event. Closing cancels those callbacks and clears the previous sheet offsets. The initial-position regression test moves the backdrop after its first measurement without a resize or input event and checks that the sheet realigns itself.

After the owner clarified that the whole phone card was visible but lower than expected, the deliberate 64 px opening gap was removed at widths up to 600 px. Phone conversations now fill the visual viewport before and during typing. Their header respects the top safe area before the keyboard opens; desktop retains the original inset. Tests distinguish these intended layouts and cover a simulated iPhone status area.

The later screenshot showed the header down near the keyboard with the reply area obscured. The message dialog now passes layout classes and a before-focus callback to `modal()`, so its geometry is applied before any retained textarea focus can trigger native scrolling. The iOS Home Screen path pins the sheet to the visible top and uses the visual viewport height without adding its keyboard-pan offset again. Non-standalone viewport positioning is retained. Tests simulate a large standalone keyboard offset and inspect sheet bounds at the exact moment the textarea receives focus; this still needs physical-device confirmation.

Member-facing coach cards, coach feedback routing and post-workout coach actions are hidden for `AUTH.coach` accounts. `cmOpen` also guards against opening the coach's own member thread through a stale control; opening/replying to a client's thread is unchanged. This is a presentation rule, with no database permission or assignment changes.

The `coach_messaging` RPC supports summary/read/send/done/dismiss. It derives recipients from existing invite assignment, verifies both profiles and coach membership, serializes thread mutations and exposes no general client write grants. Reading and resolving are separate states. A read returns a bounded chronological page and full-thread reply status; seen-message cursors protect against a reply/dismiss consuming a newer message. `coach_plan_message` copies new assigned-coach plan notes without modifying atomic plan application. Existing assigned legacy feedback is retained in threads; unassigned history stays in the original tables. See [the messaging verification and migration record](COACH-MESSAGING-2026-11-11.md) for migration order, compatibility and verification limits.

The live-update extension publishes `coach_messages` to `supabase_realtime` without changing participant RLS or client grants. Each foreground account subscribes to INSERT and UPDATE only; payloads invalidate a debounced authorized RPC refresh rather than being trusted as conversation state. Subscription handles/timers are removed on hidden/pagehide/sign-out/account reset and re-created on return; failed channels retry with a 15-second foreground polling fallback. Account generation and read-request guards discard stale callbacks. Unchanged summaries do not redraw the app, and summary refreshes avoid redrawing active workout/preview or form inputs.

`peek` retrieves conversation history and receipt timestamps without marking it read. Quiet updates use `read` only when following the latest messages, and `peek` when reading older history. They replace the message-list content while preserving the actual composer node, focus/caret and scroll; New messages provides a deliberate return to the bottom. Gap pages are fetched after reconnect. The RPC only updates null read timestamps, preventing a read/Realtime feedback loop. The latest outgoing message renders Sent/Read; dismiss still marks read, by owner decision. See [live update checks](LIVE-MESSAGING-2026-11-11.md).

| Item | Meaning |
| --- | --- |
| `strongstart_state_v3` | Local JSON `{state, logs, sync}`; current `state.v` is 6 |
| `state.settings` | Profile, units, goals, schedule, experience/comfort, pain flags, display/cardio preferences |
| `state.places`, `curPlace` | Per-place equipment/current selection |
| `state.block` | Program number/start, base plan slots, original picks, introductory easing |
| `state.ex`, `adj` | Per-exercise progression/per-slot overrides |
| `state.draft` | Session references, place, sets, feedback, guide/step/timer state |
| `logs` | Newest-first sessions; ID/date/block/week/entries and optional cardio |
| `state.weigh`, `coach`, `prevBlock` | Weigh-ins/preferences, coach note, previous-program snapshot |
| `strongstart_acct`, `strongstart_owner` | Remembered account/cache ownership |
| `strongstart_invite`, `strongstart_local_only` | Pending beta invite/retained local-only preference |
| `strongstart_hs_*` | Home Screen prompt/reminder/welcome preferences |

The keys above describe production. Development prefixes the app keys with `dev_`. Supabase manages its own project-specific Auth session storage. Do not copy/inspect tokens to establish documentation facts.

`save()` preserves the local `{state, logs, sync}` envelope and queues a save after 1.2 seconds. The optional `sync` metadata records the account owner, last shared snapshot, unresolved conflict, and latest conflict recovery copy. Existing `{state, logs}` saves and personal backups remain readable; state stays at v6 and the storage key is unchanged. No baseline is assumed for legacy copies: differing substantive device/account data is retained for review.

`read_account_snapshot()` reads state, logs, server revision, and deleted workout IDs in one database snapshot. `commit_account_snapshot()` locks the caller's profile, checks approval and the expected revision, then commits state, logs, deletions, profile name, and eligible coach acknowledgements in one transaction. Revisions, not client clocks, determine whether a write can proceed. Old direct table writes are denied, including column-level grants, so stale application versions cannot bypass this boundary.

Reconciliation compares the shared baseline, current device copy, and account snapshot. Plans/settings/progression/units/drafts are treated as one interdependent document. One-sided changes are adopted; divergent changes stop with **Review sync conflict** instead of guessing. Logs merge independently by ID; conflicting edits to the same log require a choice. The dialog preserves both versions, offers a copy/export, and stores the last recovery pair before replacing local data. Recovery is retained until the next resolved conflict, account switch, or sign-out. Sign-out remains blocked by failed or unresolved syncing.

`workout_log_deletions` remembers removed IDs; stale clients cannot restore them. An unfinished draft referencing a deleted partial log keeps its sets but receives a new history identity when finished. Explicit backup restore imports workouts with new IDs (and remaps draft references), allowing intentional restoration without weakening ordinary deletion protection.

Uploads are serialized and check account identity after every network await. Edits made during a request are reconciled against the submitted snapshot; they are never marked synced merely because an earlier request finished. The baseline and current data are persisted together. Device-storage failures stop further writes and preserve the warning; lost responses are recovered by reading the committed snapshot on retry.

Foreground visibility and online events retry syncing. Coach application occurs only on a clean shared snapshot with a plan and no active or paused draft. The server applies pending updates in ID order and marks them applied in the same transaction. A failed transaction leaves updates pending; a lost response does not apply them twice. New user edits during delivery are retained, with explicit conflict review if necessary. This is event-driven reconciliation, not continuous Realtime or field-by-field plan merging.

Coach preview exposes only supported plan edits (exercise IDs, set/rep/rest/recovery overrides, level, and note). `renderCoachSettings()` shows personal settings as read-only context; working-weight edits, workout recording, history deletion, program resets, and backups are unavailable in coach view. `coachActionAllowed()` and input/change guards prevent unsupported UI actions, while database RLS remains the authorization boundary. Previewing a different place changes only the temporary view. Sending still uses the existing `planCode()` payload; this cleanup does not expand backend permissions or add data fields.

`migrate()` upgrades older state; v4 requests renewed setup for older states while retaining some records, and v5 preserves legacy split preferences. New migrations should be compatible and tested. Version 6 adds `weightUnits`; `normalizeLogs()` tags legacy logs with their source profile unit and preserves their existing completion status. All numeric weight fields are converted by `changeUnits()`; log units are normalized before cloud/local merging, restoring backups, and coach viewing. Free-text historical notes retain their explicitly written units. Earlier incorrect switches cannot be inferred.

Paused setup records an additive `setup.savedSettings` snapshot. `save()` and Continue reconcile later Settings changes into the wizard answers while retaining unfinished wizard-only answers. Older checkpoints compare against the default profile on their first reconciliation. When saved Settings supply goals, places, level/comfort and a valid schedule for an existing plan, the changed checkpoint is retired and `onboarded` becomes true; plan, progression, logs and draft are retained. Equipment editing defers this until outside the equipment screen. An early quick-setup checkpoint still requires its equipment/experience/limitations flow before a plan exists. No schema version or database migration is required.

## Workout presentation follow-up — November 11, 2026

The remaining workout views share `.acard`, `.asection`, `aTop()` and `aFoot()` with the existing exercise/timer design. Preview, lists, exercise completion, cardio questions and completion retain their existing entry points and actions. The workout list and saved summary remain accessible dialogs using `modal(..., {sheetClass:'workout-sheet'})`, so background inertness, Escape, focus trapping, account guards and message actions stay in the existing modal system. Long previews use normal document flow instead of covering exercise rows with a sticky footer.

Superset introductions are a presentation of the existing `ex` step, not a new scheduler phase. The additive `draft.pairSeen` map is keyed by the pair's ordered slot IDs; **Start A** acknowledges it without logging any sets. A pair with already-logged sets bypasses the introduction, including older drafts with no map. Pair membership still comes from `dSlots()` and locked `draft.shape`. `fPairAction()` describes the scheduler's next destination, including unequal counts, skipped partners and disabled automatic rest; `fdone` still owns actual logging and timers.

The cardio check-in stores a pending `draft.guide.feelChoice`; **Continue** calls the existing feedback and advancement functions once. A selection can survive reload without prematurely changing cardio targets. These additive draft fields require no saved-state version/key change or database migration. The existing whole-document sync and coach save guards remain in force. See [the screen update verification](WORKOUT-SCREENS-2026-11-11.md).

## Guided navigation — November 12, 2026

`renderGuide()` uses the shared compact header/card/path components; `fTop()` accepts an optional phase segment array. Both phases use `guideSteps()` to flatten cardio parts into display/navigation steps without changing the underlying timed item or completion/logging model. `guidePath()` groups the continuous warm-up rail under Cardio and Warm-up moves; cool-down retains Cardio, Walk, Recovery (when planned), and Stretches. Both use `gstep` actions calling `gChooseStep(i,s)`. Cross-item selection delegates to `gChooseMove()`. Long visible labels are clipped within their stops; full activity names remain in the page heading and accessible labels. Header segments count the same flattened steps. The full cardio-part/move title sits above the card; timed guide card headings use Ready, Time left or Paused (side-switch gaps retain their instruction). No repeated section title is added. Each ordinary guided card always renders `.guide-next` below its primary button; its label comes from the next cardio part or guide item, the same first-working-exercise selection as `gFinishPhase()`, or Finish workout. It does not depend on remaining time. `guide.positions` is an additive map keyed by group, stable move key and selected title. It stores only the selected part, mode, paused remaining milliseconds and total; it never changes working sets or progression. `gStoreMove()` pauses and checkpoints before changing moves, using the checklist, pausing the workout or leaving through the workout list. Checkpoint selection preserves paused work; completed entries are cleared when returning from a checked-off list.

Timed preparation uses `mode:ready,end:null`. `gPrepareMove()` sends untimed rep-based items directly to `mode:reps` on initial entry, timeline selection, next move, optional-cardio choice, Back and legacy rendering. Rep targets remain display-only. Choosing Start cardio in `finq` calls `gAdvance()` immediately; repeat choice events are ignored after leaving `finq`. Subsequent cardio parts continue in `run`, with deadlines anchored to the previous deadline so `gTick()` can catch up after background time. Warm-up cardio starts with one Ready action. Selecting another part of the same running cardio in either phase retains `run`; paused selection retains `paused`. Crossing into another item uses the existing paused checkpoint path. Individual timed warm-up moves, the walk, recovery and stretches still wait at Ready. Choosing a cardio part before the initial start retains Ready. `gTick()` advances only running/gap timers and stops when a new move reaches Ready or its untimed rep target. Side gaps and cardio parts retain their durations. `gCompleteMove()` preserves the cardio effort prompt for both automatic and manual completion. Done advances one timed part or completes a rep move; duplicate Ready/Done actions in other modes are ignored. Paused time adjustment remains paused. `migrate()` initializes old checkpoint maps and converts only legacy preparation countdowns (including paused preparation) to manual Ready, retaining active/paused work and all completion maps. The state remains v6 with the same keys; no database migration is needed.

`gAdjustTime(sec)` changes the current cardio part's remaining countdown milliseconds, using the same sign convention as rest timers: positive adds time and negative removes it. It updates the existing total/remaining/deadline fields without changing planned phase durations or seeking across earlier parts. Removing the final seconds calls `gAdvance()` once; a previously paused timer remains paused if the next cardio part starts. Final completion still uses `gCompleteMove()` and the effort prompt. Accessible button labels say 15 seconds more/less. This corrects the earlier elapsed-position seek behavior behind the plus/minus icons in both warm-up and cool-down.

## Database structure

### Today session muscle preview on dev (November 15, 2026)

`workoutMuscles(slots)` aggregates the existing `EXM` primary and secondary mappings for the session's strength exercise slots. A muscle that is primary in any slot is shown as main at session level; its individual exercise rows retain their main/supporting roles. The compact summary groups shoulder and core labels, with full coverage in the popup. Both Today figures share a single accessible button and reuse `bodySVG()`. The popup uses the existing modal focus trap, background inertness and focus restoration; all muscle choices are buttons, including supporting muscles.

Today and the popup use `dSlots()` for an active/paused draft, otherwise `sessionSlots(key)`, so they follow draft substitutions, current plan swaps and location adaptation. Warm-up/cardio/cool-down are excluded from this strength-exercise map. Popup actions are allowed in read-only coach preview and do not call save or cloud functions. No state schema, storage key, database, permission or configuration changes are required.

### Today preparation edits on dev (November 14, 2026)

`state.prep` is an additive map keyed by program number, workout key and training
place. Each entry stores optional cardio minutes and movement overrides keyed
by phase plus generated movement key. Overrides retain the generated base name,
an available alternative name, inclusion, and optional reps or movement seconds.
`applyPrepExtras()` applies an override only when its base still matches and its
choice remains available; equipment/preferences changes cannot inject an
unavailable move. `migrate()` initializes missing maps without resetting plans,
logs or drafts; the state remains v6 with the same local storage keys.

`startWorkout()` copies these preferences into `draft.prep`; later plan edits
cannot change that started session. `sessionExtras()` applies the snapshot to
the actual guide and lighter sets. Timed overrides scale movement segments while
preserving side-switch gaps and labels. The November 14 Today overview used grouped Edit entry points. The November 15
refinement replaces these with read-only, initially collapsed warm-up/cool-down
dropdowns showing generated groups and movements. Today strength rows show only
Swap and quiet muscle metadata alongside targets; Plan/workout adjustment
controls remain. Native dropdown state lives only in ui.todayPrepOpen and does
not save account data. Existing preparation overrides and draft snapshots remain
compatible; the older editor functions are retained without Today entry points.

Editor saves validate whole-number targets, account/state/session ownership and
available choices. Completed movements, timer checkpoints and the active started
movement are locked. Editing upcoming movements preserves the guide's current
item by key when its list changes. `save()` retains existing local/cloud ownership
guards; coach preview has no preparation edit capability. Preparation settings
are not added to `planCode()` or coach delivery. No database migration is needed.

The baseline eight public tables had RLS enabled. Development adds the RLS-protected deletion table below. Auth identities live in managed `auth.users`. This is structural documentation, not an export of people's data.

| Table | Key/data | Purpose |
| --- | --- | --- |
| `profiles` | `id` -> Auth user; email/name, last_seen, approved_at, invited_by, disabled_at | Profile/approval/disable status |
| `app_state` | `user_id`; JSONB state; updated_at, saved_at, server revision | Latest whole state |
| `workout_logs` | Composite `(user_id,id)`; date, JSONB data | Completed sessions |
| `workout_log_deletions` | `(user_id,id)`; deleted_at | Prevent stale workout resurrection |
| `plan_updates` | Identity id, user_id, created_by, JSONB update, created_at, applied_at, optional request_id on dev | Coach update queue |
| `coaches` | `user_id` -> Auth user | Coach membership |
| `app_owners` | `user_id` -> Auth user | Owner membership |
| `feedback` | Identity id; nullable user_id -> profile, kind/tag/message/context, read_at/done_at | Historical app/coach intake; stale-client compatibility |
| `invites` | UUID id; unique code, creator/name/expiry/use/cancel fields | Single-use beta access |

Messages are constrained to 1-4000 trimmed characters; context fields also have limits. Invite names are at most 80 characters; default expiry is 14 days.

Auth-user deletion cascades through core account records. Feedback's profile reference becomes null; `admin_delete_account()` first removes coach messages and clears retained app-feedback workout context. Invite `used_by` and profile `invited_by` become null where configured.

### Authorization to preserve

- Members read their own state/workouts. On dev, coaches read their assigned members, lead coaches read their reporting teams, and organization admins read organization-wide member records. Staff personal training is excluded from all of those scopes. Members save through the guarded revision-checked RPC; direct state/log writes are revoked. Workflow-table restrictive policies also require `is_approved()`.
- On dev, profile reads allow self or authorized organization members. Organization admins may also read disabled members for account management. Staff-directory fields come from the guarded organization RPC, not broader profile policies. Client inserts allow id/email/name/last_seen; updates allow email/name/last_seen. Approval/primary-coach/disable columns are excluded. RLS-only review misses this protection.
- Feedback reads allow self or the appropriate inbox role. Inserts are limited to message/context columns; `user_id` defaults to `auth.uid()`. Inbox updates are limited to `read_at`/`done_at`.
- Invites are created by the coach-only RPC. Coaches read their own and update only `cancelled_at` on eligible unused rows.
- Coaches insert plan updates as themselves using only user_id/created_by/update columns. Clients cannot prefill applied_at or update acknowledgements directly. The atomic save function acknowledges only the authenticated recipient’s updates after applying them. Deletion records are readable only by their approved owner.
- `coaches`/`app_owners` have no client row policies. Small `SECURITY DEFINER` functions read them with an empty search path. No-policy notices do not justify making role tables public.
- Coach and owner are separate memberships. Owner membership alone does not grant coach access or beta approval: `is_approved()` explicitly exempts coaches, and the UI loads the people list through the coach path. Do not assume the roles are interchangeable.
- Reviewed definer functions check callers where needed. They are not all interchangeable with invoker functions. `coach_people()` is security invoker and relies on caller RLS.

Development migration `20261117163123_isolate_coach_members.sql` applies the owned-member boundary to profile/state/log/plan reads, plan sends, historical coach feedback and account-management RPCs. `private.coach_member_allowed()` checks the authenticated caller, trusted coach membership, invite assignment, approval, disabled state and absence of coach membership on the target. It runs as definer solely to avoid recursive profile RLS, with an empty search path and no public/anonymous execution. No members are reassigned. `private.coach_pair_allowed()` also excludes coach targets so promotion hides the former member conversation without deleting it. App-feedback owner access remains separate. `scripts/test-coach-members.sql` exercises both coach/admin directions, direct reads and denied writes, member self access, promotion, reassignment and invite redemption with rolled-back synthetic fixtures. Production needs explicit approval before applying this migration.

Development migration `20261117191817_coaching_organizations.sql` expands that initial isolation into organization-scoped coach, recursive lead-coach and separate admin authority. The organization, staff and audit tables are in the non-exposed `private` schema with RLS enabled and all ordinary client table privileges revoked. `coaching_organization()` exposes a guarded summary and admin mutation actions; helpers derive the caller from `auth.uid()`. Empty search paths, same-organization checks, a serialized organization-row lock, expected previous values, cycle checks and last-admin protection constrain mutations. Initial admin provisioning is a separate owner-authorized operation, never inferred from app-owner membership or embedded account IDs in portable migrations.

`profiles.invited_by` is now the current primary coach on dev. An admin-only same-organization transfer changes it; the original invitation creator stays in `invites.created_by`. Member self access and personal state schemas are unchanged. Member messaging reads the member's historical threads across primary-coach changes, retaining sender identities and restricting access to the current team. `private.coaching_access()` supplies member-visible names/roles. Staff replies resolve member messages for the shared team; read receipts distinguish the member side from the team side. Transfers cancel unapplied queued plan updates atomically but preserve the member's saved state/history/conversation. See [organization operations and verification](COACHING-ORGANIZATIONS-2026-11-17.md).

### RPCs and migrations

`account_status()` returns `ok`, `disabled`, or `none`; `is_approved()`, `is_coach()`, and `is_app_owner()` support access checks. `is_staff(p_user)` protects account management. `coach_people()` returns activity summaries. `create_invite(p_name)` checks coach membership; `redeem_invite(p_code)` locks the row and checks expiry/cancellation/use. `admin_set_disabled(p_user,p_disabled)` / `admin_delete_account(p_user)` require owner membership and reject staff/self targets. `handle_new_user()` is the profile trigger function, not executable by ordinary clients.

Seven remote migrations were recorded:

```text
20261111010009 strong_start_core
20261111010028 lock_down_new_user_trigger_fn
20261111013126 profile_name_from_google
20261111021934 feedback_inboxes
20261111022004 is_app_owner_no_anon
20261111025351 beta_invites
20261111031220 admin_disable_delete_accounts
```

These seven SQL migrations are now checked into `supabase/migrations/` with their original version IDs, matched in the development database. The historical account-specific owner assignment in `feedback_inboxes` was omitted from the portable file; staff provisioning is separate. Schema parity was checked during dev setup. Do not replay these migrations against production, where their versions are already recorded. New migrations must be tested on dev and reviewed in the approved release before production application; recheck current migration history before each release.

## Workout, history and coaching safeguards on dev — December 12, 2026

- State stays at v6 with the existing storage keys. `draft.startedSlots` is an optional map by plan slot. It retains exercise identity, starting targets, the original pick and limitation context alongside the existing order and logged sets. Explicit workout swaps and adjustments update the affected slot. `migrate()` tolerates missing snapshots. Once history is loaded, `keepDraftSlots()` prefers explicit substitutions and matching partial entries, then the available plan. A legacy draft without those records cannot reconstruct an earlier plan reliably.
- `painExclusions()` supplies the same hard exclusions to normal planning and body-weight steps. Check the actual equipment variant at scheduling time and recheck step changes. On resume, `limitedDraftSlots()` detects new exclusions. Skipping the remaining sets retains completed rows without awarding new progression for the skipped portion.
- `validBackup()` requires a history array and checks the state and workout structure before replacement. `reviewBackup()` checks the account and pending writes, shows both counts and offers a manual download. A remembered account can sync deletions on reconnect. Explicit account restores remap imported IDs and draft links together.
- Deleting a partial removes its draft link along with the local deletion. Completing an unlinked draft creates a fresh log ID. Recap success and the save event depend on the device write. Cloud acknowledgement remains separate.
- Coach check-in requests and marks are scoped to the account generation and member. An open note also carries the event key. Discard stale responses on a switch or reset. Convert suggested weights for display, preserving the stored number and unit when the displayed value is unchanged.

After `node scripts/build-dev.mjs`, run the Chrome tests in `scripts/test-draft-identity.cjs`, `scripts/test-bw-limitations.cjs`, `scripts/test-history-guardrails.cjs` and `scripts/test-coach-guardrails.cjs` with Node. Each also accepts `https://dev.strongstart.app/` as its first argument. These use synthetic data and block backend writes.

## Recovery, restarts and coaching on dev — December 12, 2026

- Guided rest-day sessions use the preview’s move generator and save `draft.lightMoves`. Old recovery drafts with logged lifting retain their original flow via `legacyLightLifting`. Training-day recovery remains a lighter lifting session. No storage key or schema version changed.
- `cycleStart()` normalizes ISO dates and millisecond reset times before filtering both storage modes. IndexedDB summaries include that boundary. Never reuse a summary for a different cycle. Personal records and earlier history survive a restart.
- `COACH_FIELDS` defines what can be undone and discarded. `coachPlanPatch()` builds a v2 change set relative to the member preview. The review and request use the same preview and member revision. Keep the UUID across retries of the same payload within that preview.
- Migration `supabase/migrations/20261212180523_preserve_coach_notes_and_queued_edits.sql` adds a request ID, a guarded queue RPC and a separate latest activity summary. `queue_coach_plan` checks approval, member access and revision under the profile lock also used by sync. A repeated request returns its previous delivery status. Conflicts are checked per top-level field, with individual schedule keys and body-weight moves checked separately. A pending legacy full plan must be applied first. Older clients cannot insert a full plan over a pending patch.
- `commit_account_changes` continues to defer delivery until no workout draft is active. The v2 path leaves absent fields alone. An auto-only move edit preserves streaks. A new step or graduation resets that move’s streak only. Acknowledgements and member state commit together.
- `coach_private` compares manual text with `expected_notes` and check-in edits with `expected_marks`. Old manual writes without a baseline fail closed. Existing notes are never split or reclassified. The latest activity summary is stored separately. Saved marks include a short event snapshot, with a fallback for older keys. Done and reply use the last viewed incoming message ID. A retry reuses its original boundary.

Use `scripts/test-coach-consistency.sql` only on the isolated development database. Its synthetic rows roll back. Run `scripts/test-coach-notes.cjs`, `scripts/test-coach-inbox.cjs`, `scripts/test-coach-plan-updates.cjs` and `scripts/test-recovery-restart.cjs` with Node against local source or with the hosted dev URL as the first argument. The browser tests simulate backend calls. Verify SQL and UI separately.

## Smarter training on dev — December 12, 2026

- `dayPreview()` builds a temporary plan on a copy of state. It uses one location at a time, including the draft-only `day-bodyweight` place with no equipment. The preview and start must agree on account, recommendation and session. An adjusted draft carries its own place, shape, frozen slots and `dayAdjustment.minutes`. Timed sessions omit extra cardio and trim sets or drop exercises before cutting into warm-up, rest or cool-down. A reduced slot retains `cfg.dayPlannedSets`. Individual reductions hold progression for those slots. Recovery uses the existing history-only completion path.
- `balGapCard()` uses credited weekly sets and checks whether an eligible exercise fits the selected equipment. Setup checks the first place. Step controls check the exact variants for that place and limitations. Workout swaps check the draft place. Only compatible exercises in persistent plan slots can update the plan.
- Working rows use one Log set action. Older `hard` and `hardSec` fields have no effect on new decisions or rest duration. Existing logs are left intact. An already running timer keeps its deadline. Exercise-level effort feedback and round identity remain independent.
- `applyProgression()` compares the submitted rows with the frozen target. Increases use one equipment increment after a full, consistent load and the level’s rep or time threshold, or an easy effort with no misses. Hard feedback for the exercise blocks an increase. Mixed loads repeat the lightest weight. A repeated miss requires comparable set count, range, unit of effort and load in `state.ex`, independent of loaded history pages. An incomplete or time-trimmed exercise keeps its previous target.
- `entry.plan` and `planned` describe the prescription, `sets` the work, and an optional `next` stores a numeric weight or a rep/time target. `msg` holds the reason. Old messages still display. Weight targets convert with the rest of the log. A complete recap pins its log while open so a Keep choice can update the suggestion and working weight even after viewing older or filtered history. Resaving a partial reuses its original progression baseline.
- An explicit `cfg.stepGoal` distinguishes an active body-weight step from a graduated lift with a custom range. `bwAfterWorkout()` evaluates issued sets once at completion and rebuilds readiness. Meeting a two-set prescription can raise reps. Only three goal sets advance the existing two- or three-session streak. A hard or missed result clears eligibility. The member or coach still chooses when to move up.

These fields are optional in v6. No storage key, backend migration or permission change is required. Exercise with synthetic data using `scripts/test-training-targets.cjs`, `scripts/test-workout-logging.cjs`, `scripts/test-equipment-coverage.cjs` and `scripts/test-flex-day.cjs`.

## Setup, logging, progress and coach review on dev — December 12, 2026

- Quick setup folds optional movement selection into the limitations screen. Old `moves` checkpoints and full or edited flows keep the selection step. Quick completion acknowledges the reviewed balance notice and moves question. Today offers optional rest scheduling. The profile-photo prompt waits while the first-workout guide is active and there is no history.
- `workoutSetHint()` uses the same exercise, set index and `lastUnit` or the legacy range unit. Short screens reduce the collapsed demo. Log, correction and ready actions focus the next heading and update a polite status region.
- `workoutActiveMs()` counts running time and between-set rest. Explicit pause stores `pausedAt` and reload returns to Today. Resume adds that interval to `pausedMs`. A saved partial holds `elapsedMs` and starts a new segment on resume. New sessions mark `activeTime` beside `dur`. These additive v6 fields need no backfill.
- Progress compares the latest two matching completed exercise metrics from each series, with the same exclusions as the score. Indexed history uses the exact latest values before chart sampling. Estimated maximums are stored in kg and displayed in the chosen units. Separate activities remain capped at 200.
- Apply `20261212190057_coach_attention_summary.sql` before the new coach dashboard. `coach_attention()` runs under caller RLS. The private count helper reads only that coach’s saved marks for allowed members. The client combines those counts and setup/draft flags with roster plan status and existing inbox flags. It filters by the active organization view and ignores stale responses. Member history and private notes load on demand. A failed summary leaves the roster accessible.
- Quick and full check-ins compare completed sessions within the newest 150 logs and 120 days. A read-only `page(..., {snapshot:true})` on the member’s temporary store leaves pagination and save tracking untouched. Saved review snapshots remain available beyond the window.
- Verify with `scripts/test-setup-progress.cjs`, `scripts/test-workout-logging.cjs`, `scripts/test-coach-attention.cjs` and the development-only rollback fixture `scripts/test-coach-attention.sql`.

## Program changes and client access on dev — December 12, 2026

- `programBlocked()` guards new, restart and previous program actions, including confirmation callbacks. Only recovery can replace a previous block that holds a draft. Restore the original exercise snapshots, block, timing and partial ID. A newer block with history keeps its number, start and sequence boundary. With no intervening work, restore the previous weekly schedule when available. No storage key or schema reset is necessary.
- Before recovering a partial outside the loaded page, request it as a pinned history row. Both sync paths clear a deleted ID from the current or previous draft and preserve the remaining sets. A completed old workout remains associated with its original block.
- `ringStats()` caps calendar progress at six weeks. `programFill()` uses credit for completed workouts and keeps the recorded last-week schedule after the program ends. The accessible ring label includes that credit.
- An unavailable auth library on a fresh visit renders a retry screen. Existing account caches, local sessions, saved plans and drafts retain offline access. Isolated practice and demo paths keep their entry flow. Authorization stays in the database.
- Apply `20261212203418_limit_client_grants_and_index_coaching_references.sql` after the coaching migrations. It removes anonymous table access and unused role and maintenance privileges. Authenticated members retain permitted profile fields under RLS. Role tables stay closed to client reads. Four indexes cover references used during reassignment and account deletion.
- Signed-in clients need privileged routines for account and role checks, invitations, account administration, deletion, profile photos, scoped coaching, messaging and atomic sync. Older clients use the snapshot contract. Keep these routines guarded by caller and membership checks with a fixed search path. The security advisor reports authenticated definer access and closed RLS tables even with these restrictions. Verify leaked-password protection separately in Auth when supported by the project plan.
- Run `node scripts/build-dev.mjs`, then `node scripts/test-regression.mjs` from the repository root with Playwright and Chrome available. The second command runs 54 local suites, including program transitions, sign-in fallback, keyboard flow and small-screen checks. It disables analytics ingestion. Verify hosted behavior with `node scripts/test-program-transition.cjs https://dev.strongstart.app/`.
- On the development database run `scripts/test-client-grants.sql`, `scripts/test-incremental-sync.sql`, `scripts/test-coach-consistency.sql` and `scripts/test-coach-attention.sql`. These fixtures roll back. The roster fixture checks 150 members and reports database time without a network or sign-in round trip.

## Verification and troubleshooting

### Self-service deletion (dev, November 11, 2026)

Migration `20261111195538_self_service_account_deletion.sql` adds `delete_my_account(p_confirmation text)`. It derives the target exclusively from `auth.uid()`, requires the exact confirmation `DELETE`, rejects staff via the trusted role tables, and checks the JWT session ID against a live `auth.sessions` row owned by the caller and created within ten minutes. Refreshing a token does not count as signing in again. Anonymous/public execution is revoked. No new table or column grants are added. This guarded definer RPC needs elevated privileges to delete the caller's Auth row; its search path is empty.

The function takes the profile lock used by account commits, removes coach feedback, clears app-feedback workout context, then deletes the Auth user in one transaction. Existing foreign keys remove profile/state/logs/tombstones/plan updates/sessions and null retained app-feedback profile links. Used invites retain `used_at` and cannot be reused. Existing tokens can remain cryptographically valid, but absent approval/profile rows deny snapshot commits and restricted data access. The frontend suspends persistence/sync during deletion, waits for in-flight sync, and clears account storage after success, even when local Auth sign-out reports an already-deleted user. A failed or ambiguous deletion response preserves the device copy; reconnect checks reconcile deletion. A current connected dev client with an established account sync clears its copy when no snapshot and `account_status()='none'` confirm removal. Offline devices cannot be remotely erased; external backups remain outside app control.

Run `node scripts/test-account-deletion.cjs` after building (optional hosted URL argument) for synthetic browser RPC checks, and `scripts/test-account-deletion.sql` against development only for rolled-back database fixtures. See [the deletion verification record](ACCOUNT-DELETION-2026-11-11.md) for checks and release scope.

See [AGENTS.md](../AGENTS.md) for build/local-server commands. Serve `dist/` to test the isolated development build; the current source also routes localhost to development. Use synthetic fixtures in the test database and verify hosted dev before requesting release approval. An offline fixture can disable the SDK in its served test copy, but label those checks as local-only. Do not commit fixture bypasses into the application or use production data for tests.

| Change | Relevant checks |
| --- | --- |
| Setup/selection | Fresh/partial wizard, v4/v5 state; different goals/levels/places; missing equipment; valid slot IDs and requirements |
| Workout/progression | Preview doesn't start; logging/rest/skip/undo; per-side/timed work; pause/reload; partial-set finish and next target/history |
| Saving/auth | Reopen/account switching; offline/reconnect; failed/partial upload; pending save on sign-out; simultaneous devices |
| Coach/owner | Deny unauthorized RPCs; preview doesn't save; intended payload only; draft deferral; staff/self management denied |
| Invites | New/approved/disabled caller; one-use concurrency; expired/cancelled/used codes; profile edits don't grant approval |
| Feedback | Correct recipient/context; column restrictions; read/done updates; no real test messages |
| Presentation | Phone/desktop; light/dark/colors; keyboard/labels/modal focus; long names; actual-phone Home Screen/timers |
| Release | Exact-SHA Pages success, live changed flow, console/network errors; database verified separately |

For sync problems, identify account/cache owner, draft, local/cloud timestamps, queue, and errors without exporting private payloads. Do not start by clearing storage. For access issues, check status/approval/provider, RLS, and grants before changing code. For backend defects, inspect relevant logs/advisors before schema changes; do not copy personal logs into this public repository.

Read-only `pg_policies`, `information_schema.column_privileges`, and `pg_get_functiondef()` queries help structural review. Privileged connector access does not prove client RLS behavior; role tests need a controlled isolated setup. Advisor findings/open work are in [the review](REVIEW-2026-11-11.md).

## Regression checks added November 11, 2026

Run `node scripts/test-persistence.mjs` for synthetic VM checks covering unit migration/conversion, partial completion/resume, upload draining/failures, sign-out, local-storage failure, and coach guards. `--fixture` writes an ignored local-only browser fixture under `test-results/fixture/`; it strips the SDK only in that fixture and must never be deployed. Run `node scripts/build-dev.mjs` separately for syntax/environment isolation. No database migration is needed for these JSON metadata changes. Offline app-shell reopening is covered by the new worker tests and browser checks described below. See [the sync verification record](SYNC-REVIEW-2026-11-11.md) for development-only cross-device and coach-save changes, database tests, and release requirements.

## Offline shell, dialogs, and shorter setup — November 11, 2026

`sw.js` caches an explicit allowlist of public HTML, `offline.js`, manifests, icons, and the existing Supabase SDK. Installation requires all required files, including the SDK. Navigation and listed static files are network-first with a four-second fallback to the cached copy. Auth/API responses, non-GET requests, and unrelated paths are never cached; navigation with query parameters is not stored. Cache names include the full app scope, and activation removes only that scope's old shell versions. Updates do not call skipWaiting or reload active workouts. Increment the shell VERSION when changing its cache contract. `scripts/build-dev.mjs` copies both scripts.

`offline.js` checks readiness through worker messages, exposes it in Settings, repairs missing public files on request/reconnect, and displays an offline notice. This is distinct from account sync; local account ownership and all server authorization remain in the existing app. A previously signed-in account can use its device copy during an outage. A first-time browser still needs its online sign-in/plan load. Cache eviction, separate Home Screen storage, and real-device background behavior remain platform constraints.

`modal()` provides a named dialog, initial focus, inert background, and retained focus through dialog redraws. Global Escape/Tab handlers close/trap focus; `closeModal()` restores the original or equivalent opener after callers rerender. Confirmation dialogs focus Cancel initially. No zoom settings were changed.

New setup drafts carry `a.quickSetup:true`; existing drafts have no marker and retain their full flow. Quick setup has eight core screens plus one level per selected body-weight goal, requires confirmation of each place's equipment and explicit experience/comfort/limitations answers, and defers display and detailed cardio preferences. Early pause keeps a checkpoint with no generated block. Plan generation occurs after the schedule screen. New-user defaults use a walking warm-up and no extra cardio; first-workout guidance appears on Today. This is additive JSON metadata, with no new database migration.

Run `node scripts/build-dev.mjs` for the combined persistence/onboarding and offline worker checks. Browser verification covers phone-width onboarding, saved setup resume, dialog keyboard behavior, and reopening/logging/reloading with the app server stopped. Worker tests cover total network failure including SDK fallback and cache exclusion. These do not establish physical iPhone/Android or assistive-technology compatibility.

## Editable warm-up loads — November 12, 2026

The additive `draft.rampSets` map stores separate `{w}` rows by slot/exercise ID and warm-up index. Older drafts initialize from their existing warm-up suggestion when shown. The warm-up card reuses the working-set weight control with a ramp scope; input/increment handlers write only to that map. `convertDraft()` converts these loads on unit changes, including saved previous-program drafts. The normal save/sync and coach guards remain in place. Ramp completion still advances only `rampDone`; it does not log working sets or influence progression. No schema/key change or database migration is required.

### Set selection on dev

Working-set path nodes select an optional zero-based `draft.step.i` instead of clearing `set.done`. Absent or out-of-range selections fall back to the first unfinished set (or last set when all are complete), preserving older drafts and set-count edits. Navigation retains entered values and completed counts; selecting a tile during rest preserves that timer; an explicit Ready, workout-list jump, skip, new set completion or workout end clears/replaces it. Saving a completed set returns to unfinished work in its group without logging it again, carrying weight forward or starting a fresh rest. Logging an unfinished selected set retains normal pairing, rest and completion rules. The index is an additive draft field; no schema or storage-key change is needed.

### Rest access on dev

The `frest` stopwatch nodes sit between working-set stops and show only the icon; durations remain in accessible labels and the rest timer screen. Paired moves have distinct A/B stops before each shared rest. A preview uses `step.restPreview` and optional `step.restSec` without starting a timer or altering settings/sets. `freststart` starts the existing rest timer; selecting another set leaves it running. Optional `draft.rest` stores `{pk,end,total,afterRound?}` independently of the viewed set, preserving the original rest destination across editing and reload. `fRestoreTimer` restores this record and accepts legacy `step.tEnd` timers. Timer adjustments persist the updated deadline/total. Expiry clears both timer records; an exercise editor keeps its selection, while the rest screen advances to the next unfinished set. Manual access does not change automatic-rest preferences or superset scheduling. No schema, storage-key or database migration is needed.

### Workout path on dev

`workoutPath()` renders alternating set/round buttons and rest clocks inside the exercise/rest card. Rounds derive from the existing frozen slot group and actual draft rows, including unequal set counts; absent partner rows are disabled in the A/B strip. The path does not create or mark sets. Completed stops use fill and accessible completion labels, without repeated checkmarks. A native horizontal scroller and two edge buttons retain readable target sizes; the selected stop is centered after rendering and arrows disable at the ends. Scroll and resize handlers update arrow availability; the resize observer disconnects on the next render.

Optional `draft.pathCurrent` snapshots the actual step before browsing, independently of viewed `draft.step`. Saving a completed row restores that position, including a running rest. Logging a new row, explicit workout-list navigation, skipping, or ending a rest clears the snapshot and follows the existing scheduler. Rest identity uses optional `afterRound` on the step/rest record so previewing an earlier rest does not mutate a different running timer. Expiry advances the saved cursor without replacing an active editor or unrelated rest preview. Older drafts infer the rest round from the next unfinished row; current and selected indices fall back safely after set-count edits. These are additive JSON fields, with no storage-key, schema or database migration.

### Demo-first workout and unrestricted swap picker — November 12, 2026

Exercise/rest views render a transparent `workout-demo` above the logging/timer card. `setupWorkoutDemo()` retains the same mount during same-exercise rerenders, including button increments and rest transitions, so the animation and camera do not restart. Missing/unreviewed/offline media collapses to the ordinary How to entry point. The registry and original GLBs are unchanged and remain development-only. The character uses transparent rendering with no floor shadow.

The media loader owns separate `workout` and `modal` surfaces. A modal pauses the underlying workout demo without changing its user-selected playback intent; closing restores that intent. Replacement/navigation cancels pending loads and removes the old viewer. How to retains the full instructions, muscle details and viewer controls. `scripts/test-workout-demos.mjs` validates lifecycle with synthetic model/DOM APIs; it does not validate WebGL or physical layout.

`ui.swap` holds transient picker state only. Suggestions share a movement and fit equipment/preferences; the next group shares primary muscles and excludes the movement group. Search and Browse all query the entire catalogue, with optional muscle/equipment filters, explicit detail/confirmation, existing pain cautions and equipment notices. The default in-workout scope is today only; Also update my plan makes it persistent. Coach preview uses the persistent-plan path and retains the existing save guards.

On a mid-exercise swap, optional `draft.completedSwaps` records the original frozen slot under a unique archive key. Its completed rows, planned load and effort remain in the draft's existing maps. Only remaining rows are initialized for the replacement; plan counts across both portions keep the same total. Archived slots are excluded from scheduling but included by `finishWorkout()` in history/progression under their original IDs. Existing unit conversion already covers all rows/planned loads. Fully completed exercises can update the future plan while retaining the original workout. This is an additive JSON field with no schema/key or database migration.

## Build versions and feedback provenance

`APP_RELEASES` in the inline app is the single release-note source. Both Node packaging scripts use `scripts/app-version.mjs` to validate unique, descending semantic versions and required notes, then stamp `APP_BUILD` with the checked-out full Git commit and a commit/content build ID. A public `version.json` contains this identity, environment and release history. The content suffix distinguishes local changed builds; no clock or request-time latest-version lookup is involved. The same identity versions the service-worker shell cache. HTML embeds its history and identity, preserving offline/older-tab provenance. Unpackaged source explicitly reports `source` without a deployment commit.

Migration `20261113162156_feedback_app_versions.sql` added nullable report-version/build/environment and resolution fields to the historical feedback table. It remains compatible historical schema. The direct GitHub form and retired admin inbox no longer depend on those columns; this delivery change requires no new Supabase migration. Existing rows, grants and policies remain intact for old clients. Do not apply an unrelated pending migration to production merely to enable GitHub feedback.

### Private delivery and admin inbox retirement

The current dev form sends a stable report UUID and allowlisted technical diagnostics to the same-origin `/api/feedback` Worker. Supabase Auth verifies the session against the Worker-selected project; the existing `account_status()` RPC enforces approval. The Worker fixes the destination to the private tracker, verifies repository privacy and creates issues through a server-only restricted credential. The form includes only the saved display name and verified account ID after disclosing attribution; no email, other profile fields or workout payload is attached. The owner approved production attribution and the cleaner report format after dev testing. Client-supplied fields and issue text never grant authority.

`FeedbackOutbox` is a per-account SQLite Durable Object using an environment/account hash. It persists before attempting delivery, bounds per-account intake, schedules durable retries and returns a delivered or pending receipt. Delivered text is purged; a digest/minimal receipt preserves deduplication across eviction/retries. A lost create response is reconciled by exact source marker without blindly sending again. Ambiguity that cannot be reconciled requires operator review. See [the delivery runbook, credential handling, checks and limits](FEEDBACK-DELIVERY-2026-11-13.md).

The old app-feedback list, unread polling and mark-read/done/resolution controls are removed. `inboxCards()` and `renderInbox()` retain only assigned-coach messaging. The `FB.owner` flag still supports account-management UI and is not a new permission boundary. Original database records are retained; cached older clients can still submit there. During transition, agents reconcile both source databases read-only into the private tracker. The duplicate inbox is also retired on production; publication evidence and verification limits live in the private tracker. The former `test-feedback-versions.sql` remains historical schema-test evidence; new delivery behavior is tested in the Workers runtime and app UI suites.

### Named build variants

`appVersionLabel()` formats the member-facing version: main is `v0.2.0`, standard development is `v0.2.0-dev`, and a named configuration can be `v0.2.0-dev-noir`. Settings uses only a tiny footer button; feedback uses a plain tiny label. Full diagnostic details stay in private tracker reports; release notes retain the loaded build identity.

Both packaging scripts accept `STRONG_START_VARIANT` as an optional lowercase slug (letters/digits, single hyphens, maximum 32 characters). Defaults are `main` for production packaging and `dev` for isolated development packaging. The variant is embedded in `APP_BUILD` and public version metadata; non-main build IDs begin with `variant--`, preserving it in the tracker's reported build without a database schema change. Historical database reports retain their original `app_build` values. Main is reserved for production packaging. Names describe configurations independently of branch names; adding a variant does not create hosting, change environment routing, or apply any visual/configuration changes. New test deployments must use the isolated dev build and retain dev database isolation.

The scoped feedback delivery/admin-inbox release was approved and published as `92bd527` on November 13, 2026. Production retains its previous exercise assets and UI; unrelated development version UI, animations and references stay on dev. The private tracker records live verification. Legacy Pages feedback uses the canonical authenticated API; dev retains its own backend, token and namespace. No Supabase migration or account/data mutation was applied.

## Experience preview targets

See ENVIRONMENTS.md for dev1/dev2: independent branches, Workers and browser origins sharing the existing development Supabase project and dev feedback outbox. The preview Worker forwards only feedback paths after validating the request Origin, preserving bearer authentication. It never forwards arbitrary application routes or uses production data. Branch builds stamp their variant; shared persisted state must remain compatible across experiences.

The optional reference athlete uses one alpha-tested skinned draw, a shared
2048px RGBA atlas and a 512px linear roughness map. Its hair ribbons, eyes and
body share the existing skeleton. Role textures are fetched only for the
anatomical instructor. Color atlas data is sRGB; roughness remains linear.
See [the reference-character review](REFERENCE-CHARACTER-2026-11-13.md).

## Sync problem banner (November 15, 2026)

On dev, `setSync()` updates one initially hidden `#sync` button in a sticky `.app-top` wrapper shared by normal pages and focused workouts. Only warning states show the banner; ordinary queued uploads, sending, checking and success remain silent. Coach preview keeps its separate ownership banner. Pressing the banner opens the existing sync/recovery dialog; Settings retains a manual Sync details entry, including access to the last conflict recovery. The save protocol, account isolation and conflict resolution are unchanged. `scripts/test-sync-browser.cjs` checks visibility, keyboard opening, offline/reconnect, late workout failures and recovery at 1280, 390 and 320 pixels using synthetic RPCs.


## Profile & settings navigation (development, November 16, 2026)

The profile entry opens a coaching-first hub. `SETTINGS_GROUPS` and `SETTINGS_PAGES` describe icon menus; `settingsFields()` renders the existing setting controls on direct destination screens. The UI continues to use the existing save, unit conversion, plan adjustment, consent, Auth and coaching functions. No stored-state schema or database permission changes accompany this navigation.

`settingsGo()` saves presentation-only routes in browser history, including menu scroll and opening-control focus. A per-page navigation token and account/coach-view owner scope prevent stale history entries from being applied after navigation resets or account changes. Back/Forward never restores account or workout snapshots. Equipment exits still reconcile the current plan. Ordinary bottom navigation ends the Settings history scope; reload starts a fresh scope. Messages continue to use the existing conversation overlay and draft/scroll behavior. Sign-out clears the Settings navigation scope after successful account sign-out.

## Training summaries and coaching (development, December 12, 2026)

- `createTrainingReview()` consumes each session fact during the first history pass. The local fallback runs the same calculation. It keeps a lifetime best, weekly first, last and best results by exercise and measurement, and four recent attempts per exercise. It needs no additional database query or change to stored data.
- Use completion time for a resumed workout. Skip partial, invalid and future sessions. Each program week uses the current block and restart boundary, distinct credited workouts and the recorded schedule when available. Earlier cycles still contribute to lifetime records and milestones.
- Records use Progress measurements. An estimate must beat the previous high by more than 0.02 kg and differ at displayed precision. Holds and reps must improve in their own units. Compare the completed session with the summary before saving the new log. The set cue stays provisional until completion.
- Workout rows can carry an optional `input` map for incomplete or invalid field text. Keep it separate from numeric fields. `setInputValue()` accepts a point or comma for weights and `setIssue()` checks working sets before advancing. Cleared values survive rerenders and reloads until corrected. No history rewrite is required.
- `saveWorkoutSet()` waits for the specific local write before announcing success or showing the PR, independently of cloud delivery. A rejected write restores the prior draft and timer for recovery. The display and live status share the same set label.
- `setRecord()` compares a new working set to completed history and any stronger logged set of the same exercise in this draft. The stepper and numeric inputs update the cue. Only a new `fdone` can show the celebration. It lives in the current workout view for at most 2.4 seconds, ignores taps, honors reduced motion and leaves announcements in the existing live region. Saving an edit and reopening a draft cannot replay the celebration.
- `levelResults()` requires four matching results within 56 days with the latest in the last 28 days. A changed or unsupported measurement interrupts the sequence. Body-weight steps keep their own rules. The one-rep suggestion applies only when the usual progression would hold a consistent working load. Exercise variety still controls changes at the next program.
- `trainingPattern()` uses the same time window and ranks repeated difficulty above extra reps and a flat best. For loaded lifts, `trainingWork()` requires complete, equal-load sets of 1–30 reps, excluding temporary swaps, additions and movement steps. The plan, set count and load (within 0.02 kg) must match. A recovery prompt needs two latest Too heavy ratings or both latest totals at most 90% of the lower of the first two. A flat best with more total reps on attempt four than attempt one gets positive feedback. This is a display rule. It does not change the score, targets or program rotation.
- Work summaries live in derived device facts. For older facts missing work, the existing IndexedDB summary reads the matching local log in the same transaction for up to 84 days (28 + 56), without changing records or sync metadata. Today selects one current-program tip from the upcoming workout. Progress prioritizes the current week and coach check-ins keep the existing member and time limits. The light preview reuses the adjustment dialog and its start checks.
- `createTrainingReview()` retains the latest completion time and the earliest eligible point per exercise and metric across history pages. The recap compares against the pre-save review and adds the completed workout key once. `setSync()` hides the highlight during pending or failed local saves. Weekly summaries derive goal counts from distinct workout keys and reuse saved weekly goals. No streak or award state is stored.
- `returningToTraining()` checks the local calendar date of the last complete workout and recent extra sessions. Today keeps draft, light, rest, program-end and coach contexts separate. After 14 days away the welcome takes priority over a training tip.
- Quick check-in encouragement uses a fresh positive item in the active coach and member scope. `ciEncouragement()` uses the highlight type and title only. `cmOpen()` preserves existing drafts and requires the normal message send action. The feature never sends or marks items automatically.
- The short-screen layout places the workout before the progress rings. Guided phases and superset introductions use a scrollable stage with a separate action area. The day adjustment sheet keeps its duration and start button outside the scrolling preview. Starting still revalidates the selected session and account. The week shortcut uses the same review as the weekly card.
- The desktop roster and check-in switcher reuse the active coach’s filtered roster. Switching opens the standard quick check-in for one member, with the existing account generation and sheet checks. The switcher neither preloads private check-ins nor acknowledges items. Library filtering and the equipment review use local UI state and existing setup confirmations.
- `remainingSchedule()` uses local calendar dates and the actual next workout. Previewing the week leaves the schedule alone. The coach roster derives training gaps from existing 7-day and 28-day counts, including partials, and requires completed setup and no open workout. Check-ins use only the selected member’s authorized review window.
- Run `node scripts/test-training-review.cjs` and `node scripts/test-coach-attention.cjs` with an optional development URL. Both use synthetic data. A signed-in coach and member and physical device behavior need separate verification.

## Private authoring review sequences

Review candidates accept two to four equal-size PNG/WebP frames. Optional per-frame `durationMs` is limited to 200–3000 ms and included in the content fingerprint; existing two-pose fingerprints without timing remain unchanged. The hosted store keeps old versions and publication pointers and sets a new candidate to unreviewed. The private viewer lists every pose, uses shared silhouette bounds and plays all frames with visibility/reduced-motion guards. This does not change member-app demonstration rendering, Auth, grants or workout persistence.
