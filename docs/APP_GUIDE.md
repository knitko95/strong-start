# Using Strong Start

## Private exercise review on testing

The [hosted exercise review page](https://dev.strongstart.app/exercise-guides/pose-review/) requires an authorized Google sign-in. Its **Connected to private hosted workspace** banner means saved notes, decisions, versions and reference images are shared across computers. Use Refresh workspace for newer changes. Unsaved note edits remain on their current browser. Owner review and publishing demonstrations into the workout app remain separate. See [agent access and workspace guidance](pose-authoring/hosted-workspace.md).

## Consistent controls on testing

On dev, secondary actions have larger touch areas, mode selectors use a shared highlighted style, and expandable cards and detail rows use a right-side chevron. Standard dialogs have a common title and Close control; their existing Cancel, Done and other task actions remain. Focused workout screens and full-height coach conversations keep their own layouts. Setup fits narrow phones, active equipment locations are highlighted, and light-theme helper text is darker.

## Navigation and policy appearance on testing

The profile icon opens **Profile & settings**. Equipment returns to **Places & equipment**. Weekly weigh-ins opened from **Your profile** return there and keep the profile icon highlighted; weigh-ins opened from Today return to **Today**. Coach tools return to **Profile & settings**. Browser Back and the visible Back control preserve the menu you came from.

Privacy and Terms use the same fonts, color palette and light/dark choice as the app, including **Match my phone**. The privacy page describes how optional profile photos are cropped, saved, shared and removed. The app stores only the color and appearance choices in a small display-preference cache on this browser; no account or workout data is read by the policy pages. Direct visits without that cache use Blush and the system appearance. Back to Strong Start uses the previous app page when the browser can restore it, with the app root as its normal link destination.

## Connected sign-ins on testing — November 15, 2026

Open **Profile & settings → Account & data → Sign-in methods** to see connected
Google, Apple and email identities. Sign in to the account with your existing plan
first, then use **Connect Google** or **Connect Apple**. The new provider may use a
different email, including Apple’s Hide My Email. Both methods then open the same
account. Connecting does not combine two accounts that already have separate data.

Connecting saves and syncs pending workouts before leaving for the provider.
After returning, the app verifies that the account ID stayed the same. Failed or
cancelled connections keep the existing plan and history. Disconnecting asks for
confirmation and requires another available sign-in; staff cannot disconnect Google.
Coach preview cannot manage a member’s sign-ins. No staff access is granted here.

Apple’s button is disabled until the test backend is configured. Provider linking
also requires Supabase’s **Enable Manual Linking** setting. These controls are
development only; see [setup and verification](APPLE-SIGN-IN-2026-11-15.md).

## Development storage update — November 15, 2026

The test app now opens history in pages of about 30 sessions. **Older sessions**
opens the next page; **Latest sessions** returns to the newest page. Exercise
history is paged too. The total and progress score still use your complete saved
history, including workouts outside the visible page. Charts can show selected
points from that complete history. An old workout edit/deletion updates its
baseline and trends; it does not reset your working weights.

History remains cached on this device for offline use. The first account sync
still downloads the history in small batches. **Updating progress…** means the
app is checking saved results before displaying a revised score. Personal and
sync-recovery backups now download complete JSON files, including sessions
outside the current page; keep them private. Existing pasted JSON backups remain
restorable. Close old app tabs before the storage upgrade.

On the test app, history saves in IndexedDB and syncs only changed workouts after
the initial download. Existing browser saves migrate automatically after a
successful device write. Plans, weights, history and unfinished workouts are
preserved. Keep the page open while **Saving on device…** appears; a save failure
means the latest changes are not yet durable. Offline edits sync on reconnect.

Use one active app tab per browser. If **Another tab saved changes** appears,
copy a backup from Settings, close other tabs and reload. If an older tab leaves
a second copy, close other app tabs and choose **Download both copies**. Keep the
file private. Check **Use the current app copy and keep the older copy as a backup**,
then choose **Continue with current app copy** to resume. Older-only changes are
not merged automatically; contact the owner for help recovering those changes.
The older copy remains under **Profile & settings > Account & data > Backups >
Download device recovery copies** until sign-out, account switching, deletion or
clearing browser data. Recovery downloads include all off-page workouts and both
versions. The combined file is not a single backup to paste into Restore.
Personal backups remain `{state, logs}`. This update
is for dev review; production is unchanged.

## Exercise artwork review

The separate [development review dashboard](https://dev.strongstart.app/exercise-guides/pose-review/) starts with the eighteen approved pose pairs. Click **Needs review** above the exercise list to see only the latest versions awaiting your review, including versions where you requested changes. **All exercises** and **Approved** are also clickable. A fresh session opens the review queue when candidates are pending. Search or filter the list, inspect individual poses, compare a candidate with its approved version, read reference/audit notes, and approve or request changes for an exact version. Review approval does not change the workout images or publish a release. Missing audits remain labelled as not audited.

The hosted dashboard saves drafts in that browser, with JSON export/import for handoff. For shared subagent work, run the local authoring server: its dashboard saves private records directly to a disk workspace. Notes and supplied reference images are kept outside public runtime files. See [the authoring workflow](pose-authoring/README.md) for startup, generation, audit and fresh-chat handoffs.

In the local dashboard, **Your reference images** lets you choose a PNG, JPEG or WebP image, add a label and optional guidance, and save it with **Add reference image**. Images remain private on this computer and are available to agents for later revisions. Each image may be up to 5 MB; an exercise can have 20 additional references. Adding a reference preserves the demonstration and approval. JSON review exports contain metadata only; keep the private workspace folder to back up the image files.

The demonstration comes first, with **Your review** directly underneath and reference images after it. Generation brief, independent audit and decision history are collapsed by default; click their headings to read the details.

## Two-pose exercise demonstrations on testing

Reviewed exercises use transparent pose demonstrations in the workout and How-to views on development. Most switch between two positions every 0.9 seconds. Kettlebell Gorilla Row alternates sides and returns to both bells down between pulls. Half-Kneeling Single-Arm Cable Chest Press presses forward at chest height. Existing saved plans and history keep the same exercise reference. These demonstrations have no play/pause, speed or camera-rotation controls. Expand remains available during workouts. Reduced-motion preferences show a still first pose. Playback suspends while hidden, offscreen or covered by a sheet. Other exercises retain the existing 3D demonstration or written instructions. Images load on demand; the next workout exercise can preload, and images already loaded are available from the public offline cache.

## Optional usage analytics on testing

The test app offers optional selected-interaction analytics through PostHog. It
is off until you choose Allow analytics on Today/setup or Profile & settings → Account &
data → Usage analytics. Expand that card to allow or turn off analytics; its
collapsed header shows the current On/Off choice. Change the choice there anytime. The choice applies to this test browser
and does not sync. Names, emails, entered text, health details and coach messages
are excluded; there are no recordings. This version leaves live analytics off.

## Dev2 exploration demo

[Dev2](https://dev2.strongstart.app/) opens automatically with a sample Demo user and gym plan using the regular development interface. No login is required. Explore the plan, exercise library, workout recording, history and settings. Workouts you record appear in History; changes persist in that browser only. Settings > Account & backups > Demo user > Reset demo clears the demo and creates a fresh sample plan.

This local demo has no signed-in account, cloud sync, coach messages or staff tools. Use [the regular test app](https://dev.strongstart.app/) with a real test account for those features. Existing signed-in preview data is kept separately and is not loaded into the demo.

Reviewed against source commit `149f807bd8e67c7c95204157e07e33e1202763a7` on November 11, 2026. This guide describes implemented behavior. See the dated review for what was actually exercised.

## Opening Settings on dev

Tap the profile icon in the top-right corner to open Settings. Its badge shows unread coach messages, and it stays highlighted in Settings and its related screens. The bottom navigation contains Today, Plan, Library and Progress. The existing Settings categories and controls are unchanged. The profile shortcut is hidden during sign-in, setup and focused workouts.

## Trying changes before release

Use [the testing app](https://dev.strongstart.app/) to review changes from `dev`. Its Testing banner identifies the separate environment. Sign in separately; test accounts, plans, workouts, messages, and invites do not transfer to the [live app](https://strongstart.app/). Do not restore a real member's backup into testing.

Changes are built and tested on dev first. The agent will provide the tested changes, results, and any database changes for your review. The live app is updated only after you explicitly approve that release. Asking for a feature or fix, or approving a previous release, does not approve a new live release. See [the release process](ENVIRONMENTS.md).

The independent [dev1 preview](https://dev1.strongstart.app/) shares test accounts and saved data with dev, with a separate sign-in. The [dev2 demo](https://dev2.strongstart.app/) uses browser-only sample data as described above.

## Joining and signing in

The public sign-in page describes workout planning, exercise instructions, tracking and coach messages before sign-in. **Privacy policy** and **Terms of Service** stay visible in a footer at the bottom of the screen while the sign-in content scrolls; the account card in Settings also links to both. These pages were approved and published November 11; Google branding is verified; publishing the approved branding is pending. This update adds no age gate, consent checkbox or change to account access.

1. Open the coach's invite link in the browser where you intend to create your account. Each invite works once and normally expires after 14 days. The app also accepts a pasted invite link or code through **I have an invite**.
2. Create an account with Google or an email address and password of at least eight characters. Google is offered when enabled in the Supabase project's public Auth settings. Returning users sign in to their existing account; already-approved users do not need a fresh invite.
3. A cancelled, expired, or already-used invite needs attention from the coach. A disabled account sees **This account is paused**. **Check again** retries access; it does not reactivate the account.
4. Use **Forgot your password?** for the email reset flow. Finish it on the link's destination page. Do not create a second account to recover an existing one.

The beta requires an invitation. If a new device cannot load sign-in, it shows **Sign-in unavailable**. Check your connection and tap **Try again**. A device with a saved workout, plan or existing local session can still work offline. Let it sync after reconnecting.

## Putting it on a phone

The live app is now [strongstart.app](https://strongstart.app/). Use your existing account there after checking that the old GitHub Pages app says **Synced**. An unfinished workout saved only in the old browser/app does not move automatically. The new address needs its own Home Screen installation; keep the old one until your account data is verified. See [transition details](DOMAIN-TRANSITION-2026-11-11.md).

The app fits the phone's width and scrolls vertically. The bottom menu stays fixed, with extra clearance for rounded edges and the home indicator; it remains hidden during setup and the focused workout flow. The test app allows pinch zoom on the page and in panels. A short phone shows a smaller exercise demo so the set controls stay in reach. Use the expand button for a larger view. Form fields use at least 16px text on phones to avoid focus zoom.

After sign-in, supported phone browsers show Home Screen instructions before setup. On iPhone/iPad, use the browser's Share menu and **Add to Home Screen**. On Android, use **Install Strong Start** if available or the browser's install/Home Screen menu. Browser versions can change the exact controls.

The iPhone Home Screen app may require signing in again because its sign-in storage is separate from Safari. A skipped installation screen can be revisited from the reminder on Today; dismissing that reminder hides it for a week. Desktop and standalone sessions do not show the same prompts.

Offline files download automatically during an online visit; there is no Offline access card in Settings. Sign in and load your plan first, and allow the download to finish before going offline. Once cached, the app can reopen, log sets, and resume a saved workout without the app server. Account sync, sign-in, messages, and coach updates still need a connection. Reconnect and check sync before relying on another device (on dev, use **Profile & settings > Account & data > Sync status**). Clearing browser data or browser storage eviction removes offline files and local data, so another online visit is needed afterward. A Home Screen installation may need its own first online visit. Background/locked-screen timer accuracy still depends on the phone.

## Finding your settings

On the test app, tap the top-right profile button for **Profile & settings**. Coaching stays first: members can message their assigned coach, while coaches can open **Manage your people**, **Messages** or **Invites**. App owners retain their existing people-management tools; ownership alone does not grant access to coach conversations.

Your name opens **Your profile** directly, with personal details and weigh-in preferences. Icon menus below it organize the remaining controls:

- **Your training plan:** goals, schedule and workout length, workout split, workout order, places and equipment, experience level, pain and limitations, exercise preferences, and the 6-week program.
- **During workouts:** cardio, timers and sounds.
- **App preferences:** appearance and weight units. Changing units converts saved weights using the existing conversion behavior.
- **Account & data:** sign-in methods when available, sync status, backups, privacy and terms, optional usage analytics, and account actions. Usage analytics remains a collapsed On/Off card. Account deletion retains its confirmation and staff restrictions. Restoring a backup has a separate screen with replacement warnings.

Each option opens its controls directly. Changes save automatically; the save indicator distinguishes device storage from account sync. The Back button and browser Back/Forward retain menu position and focus. Opening Schedule from Plan returns to Plan; opening weigh-ins from your profile returns to your profile. Navigation changes no saved plan or history. Coach member-preview settings remain restricted and view-only except for the already-supported level changes.

## Body-weight moves

In quick setup, open **Body-weight goals (optional)** on the limitations screen to pick pull-ups, chin-ups, push-ups, dips, hanging leg raises or single-leg squats. Each choice adds a starting-level question. The longer setup and the separate goal editor keep their own selection screen.

Each move is a ladder of steps. Your answer sets your starting step. On the test app, meeting the goal in all three sets for the required number of workouts prompts you to move up when you control progression. A swap for that workout does not count. The final step can become a regular exercise with added weight.

The move goes first in workouts that already train that pattern, up to twice a week. Moves that need a pull-up bar or dip bars are unavailable when no place has them.

On the test app, setup, member and coach controls check each step against the selected limitations. You can still choose compatible steps. If a saved step becomes unavailable, your goal stays saved and the app leaves the conflicting exercise out of the workout. Caution messages alone do not block exercises.

**Plan › Body-weight moves** and **Settings › Goals** open each move's page: the steps, **Go back a step**, **Move up now** and **Remove from my plan** (the step is kept if it's added back). In a workout, Swap lists the easier and harder step first, for that workout only. The library lists every step; "Only moves that fit your level" shows steps up to one past the current step. New step exercises have no demonstration yet. In a member's app, a coach can use Go back a step and Move up now and turn **Move them up automatically** off or on; these go out with the coach's other plan changes (plan update field `moves`).

## Coach check-in

On the test app, **Saved for later** keeps an item and its note until **Done**, even after the original week or workout falls outside the recent list. An older saved note can still appear without its original event details. If another tab changed the list, reopen it before trying again.

On the test app, private notes stay with the member and check-in item you opened. Reopen the item if you switched accounts or members while editing.

Open **Check-in** on a member’s row to review new items from the last 30 days. **Recent bests** compares completed workouts in the most recent 150 logs from the last 120 days. **Needs a look** can flag the same weight and reps for three workouts, repeated skips or missed workouts. Choose **Mark all as seen** or **Open full check-in**.

The full check-in opens in the member's app (also from **Check-in** in the coach banner): each new item has **Seen**, **Save for later** and **Add note**; **Mark the rest as seen** handles the rest. Saved items keep their note until **Done**; seen items show under **Earlier** and are dropped after 30 days. Marks are stored with the coach's private notes for that member (`coach_private` action `checkin`), so only that coach sees them. Coach messages such as "Something hurt" are not part of the check-in yet; they stay in Messages.

## Setup

New members enter their first name, age, body weight and height. Gender is optional. Choose up to two goals. If you have an invite, you’ll see the coach who invited you and any setup path they picked. Otherwise you can look up a coach by code or continue without one if you already have access.

**Send request and continue** shares your name and current setup answers with that coach immediately. Finishing setup sends the rest, including any limitations. A coach can review your answers before deciding. If you’re waiting for access, keep using the same device until your coach accepts. That’s where your workouts are saved while you wait.

Choose quick setup, a detailed plan built around you or **I have my own plan**. In the last option you can set a program length or decide later. Create your first workout now or return to Today. Open **Saved workouts** on Plan to start a workout or use it in your schedule when you have permission to edit. You can change paths under **How you use Strong Start** in Settings.

The coach button opens messages, check-ins and shared notes. You and your coaching team can edit shared notes. A coach’s private notes stay separate. During a workout, use **Ask your coach** in the exercise menu.

If you pause setup and update your information in Settings, those saved changes carry into the paused answers. Once you have a plan, goals, training places, experience/comfort, and a valid schedule saved, a Settings change clears **Finish setting up** without rebuilding your plan or resetting progress. If setup is still incomplete, Continue keeps your saved information and unfinished answers.

The full legacy/edit flow also offers detailed training-history, color, and cardio questions. Some questions depend on earlier answers.

- Goals: lose weight, build muscle, get stronger, feel healthier, or move more athletically (jumping, sprinting and changing direction for everyday sports; not specialised athletic or powerlifting programming).
- Places: gym, full-size gym, home, apartment/hotel gym, or anywhere. Check actual equipment at each place; presets are starting selections.
- Levels: Just starting, Getting back into it, Training regularly, and Leveling up. Experience answers suggest a level, which the person can change.
- Schedule: two to five fixed weekdays or a flexible number of workouts per week. Session lengths are 30, 45, 60, or 75 minutes; optional cardio after lifting is additional.
- The first selected place is the main place used to build the plan. Switching places on Today adapts unavailable exercises where a suitable alternative exists; slots may be absent where there is no candidate.

Body-weight entry uses the same range in setup, Settings, and weigh-ins: 40–900 lb (18.14–408.23 kg at display precision). Setup and Settings allow a blank value; weigh-ins require a value. Invalid entries show an error and leave the saved weight intact.

Review the proposed first week, then choose **Looks good, let's go**. **Save and finish later** saves partial setup and provides Continue on Today. New questions can appear later as one-time prompts without a complete setup restart.

## The five main tabs

| Tab | What to do there |
| --- | --- |
| Today | Centered nested rings for weekly workouts and program progress, one main workout card, unread coach messages, a collapsed Other workouts list, then compact reminders. On the test app, the Today at location buttons sit above the workout card when multiple places are available. Show workout plan expands the session overview. Exercise numbers occupy a centered column without periods, matching Other workouts previews; names and targets align beside them. Muscle groups follow sets and reps in quiet muted text; Swap is the only strength-exercise action on Today. Warm-up, cardio and cool-down start collapsed and expand to show the actual movements grouped as cardio, mobility, lighter sets, muscle recovery and stretches. On the test app (0.28.0, owner decision Nov 23, 2026), warm-up and cool-down moves on Today have a drag handle, Swap (when alternatives exist), × and **+ Add a warm-up/cool-down move**, and Today exercises have × beside Swap. × asks **Just the next {workout}** or **Every {workout}** (people with a coach get only the next-time choice) and shows an Undo toast; next-time removals are listed as "Skipping next time" with Undo and apply once when that workout starts. Every-week removals are recorded as hidden moves. The optional cardio summary has no editing controls. Existing saved preparation choices still apply, including to paused workouts. Plan and in-workout adjustments remain available. The corner time includes warm-up and cool-down. Warm-up, cardio and cool-down headers use plain minute durations without prefixes (cardio shows Off when disabled); cardio contents omit the combined workout total. Start workout starts directly. A paused/partial workout takes priority with completed/planned sets, the saved phase or next exercise, and Resume workout or Resume remaining sets. After completing a workout today, a saved recap appears and View next workout opens its preview without starting. Fixed-schedule rest days show the next planned date and Train today; flexible schedules do not show a rest-day card. Coach preview retains View workout and cannot start a session. Other workouts still open their preview before starting. Coach messages appear only when unread, with read/dismiss actions retained. |
| Plan | Review the week, muscles trained, exercise targets, and persistent swaps/adjustments. Each move in an open workout shows only sets × reps and its main muscles (like Today), with **Adjust** and **Swap** as bold text links. |
| Library | One list of exercises plus warm-up moves, stretches and foam rolling/massage ball work (browsing never changes a workout). Rows show only the name, with the muscle thumbnail and ›. Search names/muscles and filter by body part (adds Hips and hip flexors, Neck), equipment (adds Foam roller, Massage ball, Mat, Bench or chair, Wall or doorway, Rail or post, Broomstick or towel) or movement type, grouped as Warm-up and cool-down (Mobility, Activation, Dynamic stretch, Static stretch, Power and footwork, Foam rolling, Massage ball) and Strength. Warm-up/cool-down moves needing a foam roller, massage ball, band or weights count as equipment you don't have when your place lacks it; **Only moves that fit your level** applies to exercises. Tap a warm-up/cool-down row for its body part and type, what you'll need, where to do it, steps, target diagram and any available demonstration. Equipment/level filters affect what is shown. Tap anywhere on an exercise row (marked with ›) to open **How to do it**, with the same steps, equipment list, and muscle diagrams available in workout previews. Closing the instructions returns to the library with your filters kept. On dev, exercises matching pain areas selected in Settings have an amber warning bubble to the left of the name. Their how-to cards identify the affected areas in a warning above the steps. Warnings include plan-exclusion matches plus caution-only cable and band pull-throughs for the lower back. Those two exercises remain available; turn off **Only moves that fit your level** to browse excluded exercises. Unmarked exercises are not a guarantee of pain-free movement. |
| Progress | Review saved sessions and exercise progress; expand a session for details. |
| Settings | Change profile, goals, schedule/split/order, places/equipment, level/limitations, exercise choices, cardio, weigh-ins, timers, program, account, and backup. |

## Exercise demonstrations

On the test app, Today's expanded workout plan includes 88px still previews for the 18
exercises with approved artwork. Each uses a fixed selected pose and tight framing that
keeps the person and equipment visible. Tap the preview to open the exercise demonstration.
Other exercises, or images that cannot load, show a neutral demonstration button; names,
targets and Swap remain available. Preview viewing does not change the workout or plan.
See the [preview selection and framing rules](EXERCISE-PREVIEWS.md).

The test app's demonstration gallery also has a **Character** selector. Choose
**Rose athlete · realistic draft** to compare the clothed female candidate with
the anatomical instructor while preserving the paused pose and camera. The
selection lasts for the page session; a fresh app session starts with the
anatomical instructor. Muscle highlighting is available on that instructor.
[Character studio](https://dev.strongstart.app/exercise-guides/character-lab.html)
opens the draft directly. The current face/hair and covered-bust refinement is described in [the reference-character review](REFERENCE-CHARACTER-2026-11-13.md). Appearance, contact fit and physical-phone
performance remain under review; see [comparison notes](CHARACTER-COMPARISON-2026-11-13.md).

The development exercise text has undergone a NASM reference audit with corrections to six cues and shared instructions for timed movement, power exercises and warm-ups. Reference coverage is incomplete and some NASM pages contain conflicting information; this is not professional technique certification. See the [audit, sources and remaining limits](EXERCISE-AUDIT-2026-11-11.md).

On the test app, all 320 strength exercises have 3D demonstrations using the shared muscular character. New demonstrations are drafts for owner review; the eighteen earlier body animations are retained, with loaded-hand grip repairs. The Library no longer shows the full-set review button. Drag to rotate, pause, choose half speed, scrub the movement, use Front/Side/Back, or toggle muscle highlights. Library how-to cards and swap previews open the matching strength demonstration; guided warm-up/cool-down how-to sheets open their matching movement or cardio/recovery variant. The same character and skeleton are reused while motion, role maps and missing equipment load on demand. Cached demonstrations can be selected without a connection; full offline library availability is not promised. Written instructions remain available if media fails. This complete draft set is enabled only in development; see [coverage, authoring and verification limits](COMPLETE-EXERCISE-ANIMATIONS-2026-11-13.md). The [form/equipment correction candidate](exercise-animation-audit/corrections.md) includes fitted supports, revised machine mechanisms and a dedicated linked-handle air bike; air-bike guide labels open that matching demonstration. The [detailed grip and joint-motion follow-up](exercise-animation-audit/form-detail.md) also checks hand placement and movement-specific form notes. The corrected assets remain owner-review drafts on the test app.

## Exploring the muscle map

On the test app, Today's compact workout card shows the workout name and a short muscle summary beside front and back figures. Tap either figure to open **Muscles worked**. The popup lists main and supporting muscles; selecting one shows the exercises that work it and their roles. Highlights describe general muscle involvement, not intensity or individual technique validation. The preview follows the actual exercise choices for the selected place, including swaps. A paused workout uses its saved session exercises. Browsing does not start, change or save a workout, and it also works in coach preview.

Plan uses one layout in the member's own app, for people coaching themselves and in coach view (owner decision Nov 20, 2026): Schedule (day pills; no separate Edit schedule link, owner decision Nov 20), Split, Focus areas, the place line, then one **Your workouts** card (**Workouts** in coach view) listing numbered workouts with Up next, Renamed and the same open/close arrows. Coached members see **Change** on Focus areas (opens Settings › Focus areas) unless their coach set it; coaches and self-coached members use **✎ Edit plan**.

On the test app, Plan opens with a compact **Schedule** card: workouts per week, session length and selected weekdays, or **Any days that work for you** for flexible schedules. The card has no edit link (removed Nov 20, 2026); change the schedule with **✎ Edit plan** or Profile & settings > Your training plan > Schedule & workout length. Selected days are reminders, separate from the repeating workout order.

Under **Your workouts**, each workout group is a numbered, collapsed dropdown. Its name, focus and time remain visible, and **Up next** follows the same recommendation as Today. Expand it to see exercises and use Adjust or Swap. Groups open independently and stay open while making adjustments during the page session. The location selector still adapts exercises for the selected place. **Plan help** holds the Swap/Adjust instructions and timing notes.

On the test app, **Why this plan** is a collapsed dropdown after the workouts and muscle coverage. Open it to read the existing explanation of your goals, reps, rest and progression. It no longer appears on Today.

**Balanced plans** (dev, Dec 9, 2026): the app builds every plan so each major muscle group gets a weekly minimum for the person's goal, swapping moves rather than adding time. If a short plan (for example 2 days of 30 minutes) still leaves some groups light, **Your plan is ready** lists them with **Make it N min**, **Add a day** and **Looks good**. Smaller moves for different muscles are paired as supersets, and rests follow the goal (owner decision Dec 14, 2026; `REST_BY_GOAL`): build muscle 120/90/75/60 s for main lifts, second lifts, accessories and small moves; get stronger or athletic 150 (180 for Leveling up)/120/90/60 s; lose weight or feel healthier 90/75/60/45 s. Several goals take the longest. Short workouts trim rests to no less than 60 s with a muscle or strength goal (45 s otherwise), then pair moves. Body-weight goal steps count half toward weekly sets and replace an isolation move for the same muscle. No-equipment plans can now use bodyweight squats, reverse lunges, wall sits, calf raises (two-foot and single-leg on a step), single-leg glute bridges and sliding leg curls, plus floor ab moves: crunch, reverse crunch, sit-up, bicycle crunch, alternating heel touch, Russian twist, side plank hip dip, flutter kicks and V-up.

Expand **Plan > Muscles this week** below the workouts (since 0.37.1 it holds the weekly sets chart first, then the body map) to see the week's planned training on front and back diagrams. Tap a muscle, or use **Choose a muscle** to open the large-button list grouped into Upper body, Core, and Lower body. Choosing a name closes the list, highlights the muscle, and shows its primary and secondary exercises and estimated weekly sets. The list scrolls on shorter screens. Browsing the map does not change your plan or workout progress.

After selection, the muscle's name becomes the outlined selector button (for example, **Quads ⌄**), with estimated weekly sets beside it. Tap that button to choose another muscle; there is no separate repeated muscle heading.

## Starting a planned workout

Start your next workout from **Today** or choose another from **Other workouts**. If you paused a workout with a different place or duration in an earlier test build, **Resume** keeps those choices and your logged sets.

In setup and on Today, **Muscles without sets** lists gaps for the selected place. Check available equipment or review a compatible body-weight goal. You can continue with gaps. If a step needs different equipment, your progress stays saved. You can change places or wait before moving up. A swap on a body-weight step lasts for that workout.

## Doing a workout

Tap **Log set**. When the previous workout used the same exercise and unit, **Last time** shows the corresponding set. Tap a completed set to correct the weight or reps, then **Save changes**. Rest follows the planned time. Adjust by 15 seconds or tap **Ready**. Paired exercises still rest after the pair.

Use **Pause workout** when you leave. Today keeps your place after a reload. New workout times include rest between sets and exclude explicit pauses and breaks between partial saves. Older saved times stay as recorded.

On the test app, expand the equipment groups during setup to review your selections. **Change equipment** lets you correct them. Confirm each training place before continuing. In **Library**, the equipment link counts only additional results matching the current search, level and filters. **Clear filters** restores the default level and equipment choices.

On short phones, **Today** puts the next workout before the progress rings. The primary action stays in view while you scroll through warm-up, superset and cool-down details. When editing a plan, tap the workout header to expand it or use the separate **Rename** action.

After you save a completed workout, the recap celebrates new personal bests and milestones. Your first improvement in a measurement can earn **First gain**. Completing a different workout for each planned session earns **Weekly goal reached**. Repeating the same workout counts once toward that goal.

Open **Next targets** in the recap to see your suggestions for the next session. The app uses the weight and reps you logged and how the exercise felt. You can also find earlier suggestions in the session’s **Plan & progression** details.

On the test app, a gold trophy below the weight and reps tells you when the numbers would beat your personal record (PR). Change either number to see the cue update. Loaded lifts use estimated max, holds use seconds and rep-based movements use the best rep count. The comparison below **Log set** shows the previous and projected values.

Enter a weight with a decimal point or comma, such as 22.5 or 22,5. If you clear a suggested number, enter its replacement before logging. Use whole reps or seconds. The set stays open if a value needs correction.

Tap **Log set** to save on this device. The confirmation uses the set number shown on screen, including warm-up sets and paired exercise letters. If saving fails, your entry stays open. Check the sync warning before retrying. For a personal record, a brief trophy animation plays after the local save while your workout continues. Reduced motion shows a still trophy. Finish the workout to confirm your record in the recap. First attempts, ties and edits skip the celebration. A later set must also beat your best set in this workout. The recap celebrates your first completed workout, then 5, 10, 25 and each multiple of 50.

On a rest day, **Recovery** starts the walk or bike ride and stretches shown in the preview. Guided activities keep their moves when paused and reopened. If an older recovery draft already has logged lifting sets, you can finish that original session. On a training day, **Go light** still offers lighter strength work.

On the test app, a started workout keeps its exercises and targets when the plan changes. If a new limitation rules out an exercise, review the prompt on resume and skip its remaining sets to keep the work already logged. If you delete a partial session from history, you can still finish the draft. It saves as a new session. Check the recap for confirmation that the device saved your work.

On dev, workout screens account for the Testing banner and phone safe areas before positioning the bottom buttons. Longer screens scroll normally, with space below the controls. See the [spacing and screen coverage review](WORKOUT-LAYOUT-2026-11-11.md) for the remaining differences between the older screens and the new design.

On the test app, workouts are numbered independently of weekdays. **Up next** follows your completed workouts across program weeks, then loops back to Workout 1. For a Monday/Wednesday/Friday schedule started on Wednesday, you can do Workout 1 Wednesday, Workout 2 Friday, and Workout 3 Monday. Missing Friday leaves Workout 2 ready for your next visit. The selected weekdays appear separately as your planned schedule; you can train on another day.

Only completing the recommended workout advances that order. You can still preview or do another workout, but an extra/repeated workout does not skip the one that was next. A partial workout remains resumable and does not advance the order. Weekly progress remains separate, counting distinct completed workouts in each seven-day program week. A partial finished in a later week counts in the week it is completed. Starting a new program or explicitly restarting week 1 begins at Workout 1; history and working weights remain.

1. Tap a workout under **Other workouts**. On the test app its preview uses the same 88px stills, numbered exercises, quiet sets/reps/muscle details and warm-up/cardio/cool-down dropdowns as Today. The workout plan opens expanded and can be collapsed. Browsing does not start a workout. Use **Reorder**, **Swap**, or tap an exercise preview for its demonstration, then choose **Start workout** when ready.
2. Choose **Start workout**. Follow the timed warm-up, then the exercise flow. Timed guided moves wait for **Ready**; rep-based moves open directly at the read-only target and **Done**. A numbered move timeline replaces the Back/Skip navigation around the clock; its current and completed colors match the working-set timeline. A list view and workout-list menu let you navigate between session parts. On the test app (0.31.0-dev, owner decision Nov 24, 2026) foam rolling in the cool-down is one step per muscle (for example, Foam roll glutes), or massage ball spots when only a ball is available. The number of spots comes from the workout length, spare time and the muscles trained. Each step has the move's demonstration with How to in it, and a **Timer · 30 s | Passes · 8** switch remembered in settings. The timer starts after a 5-second Get set, has −15 s/+15 s and pause, and runs one-sided spots per side with an automatic 5-second switch. Passes work like reps: −/+ to record what was done, then Done. On the test app the workout list shows Warm-up and Cardio and cool-down as collapsible groups: finished and current moves are locked; others have a drag handle and More (Swap for a similar move, Move to the end, Remove with Just today/Every week, coached members Just today), plus **+ Add a warm-up/cool-down move**. Every-week removals made during a workout (exercises included) are recorded as hidden moves. **Profile & settings › Your training plan › Hidden moves** lists them with **Bring back**; the Library marks them Hidden and their how-to card shows a Bring back banner. Bring back only makes the move an option again when the app builds a new plan; it does not return to the current plan (use + Add to put it back now). New plans skip hidden exercises. Every warm-up and cool-down move offers swaps: when it has fewer than three built-in alternatives, similar library moves of the same kind for the same body areas that fit the equipment are added.
3. Enter actual weights and reps (or seconds), then mark a set done. Weight defaults are suggestions. On the test app, the single warm-up set is part of the first lift (owner decision Nov 20, 2026; replaced multi-set ramp-ups and is no longer listed under Warm-up): it is set 1 of that exercise (3 working sets show as 4), 10 reps at about half the working weight, not logged, and lists read "1 warm-up + 3 × 8–12". It also has a weight field and +/− controls; changes are saved for that workout without changing working weights or counting as logged sets. Per-side and added-weight labels matter; follow the displayed instructions.
4. Rest timers can start after sets; recovery timers can appear between exercises. On the test app, rest, recovery and guided timers play a short chime at 3, 2 and 1 seconds remaining, then a longer chime at zero when timer sound is enabled. Paused timers and skipped rests stay silent; missed countdown warnings are not replayed after returning to the app. **Too easy** / **Too heavy** feedback and completed sets influence future targets. Skipped/unchecked sets do not count as completed work for progression.
5. Use the pause/end control to **Take a break**, **End workout**, or **Discard**. Pausing preserves the draft and adds Resume on Today. Reloading can reopen the draft automatically. End saves completed work. An unfinished session is labeled **Partial**, shows completed/planned sets, and stays available through **Resume remaining sets** on Today, including after a reload. Finishing the remaining sets updates the same history entry. Discard throws away unsaved work after confirmation; an already-saved partial history entry remains.
6. Complete the cool-down and choose **Finish workout**. At least one checked set with a positive rep/seconds value is required. The recap shows working sets, time and save status. Tap **Done** to close it, or expand **Next targets** below the button to see exercise targets. The session appears in history. Only a session with all planned working sets finished counts toward weekly completion; repeating the same workout does not inflate that count. Warm-up/cardio/cool-down are not counted as working sets. Older logs without completion metadata retain their existing completed status. On the test app, saved and finished workout summaries have no coach-message button.

On the test app, exercise and rest screens place the shared 3D character above the set controls or timer, directly on the app background. Drag to rotate, pause/play, or expand it. Unavailable demonstrations keep the compact How to entry point; tips, instructions and muscle/equipment details live there. Weight/reps controls, paired rounds, the connected set/rest path, editing and running rests retain their behavior. Saving a completed set returns to the current step. Tap **Workout list** in the workout header to jump between session parts or open **More** beside an exercise to swap it. **Workout list** and **Workout menu** use matching buttons and open directly below them. The list scrolls under its header. Tap **×** in either panel to return to the workout. The **Workout menu** next to it opens Last time, Adjust, Skip, Pause, timer sound, feedback and End workout. The **Timer sound** switch turns sounds on or off and keeps the menu open. **Last time** and **Adjust** open within the workout menu. Tap **Back** to return to the menu. Open **Adjust** for one-off set changes or to edit training targets. **End workout** opens the leave prompt inside the workout menu. Use **Back** to return to the menu or **Keep going** to return to the workout. The **Discard** and **End without saving?** confirmations stay within the same menu. **Back** and **Cancel** return to the leave prompt and keep the workout open. **Skip this exercise** opens its confirmation inside the workout menu. **Back** and **Cancel** return to the menu and keep the current exercise. Guided warm-up/cool-down screens share the compact header, card, timeline and menu pattern described below. Workout screens share a compact header without the brand: an exercise/superset count above the progress segments, the Workout list button, and the three-dot menu, softer panels and compact inputs with vertically centered minus/value/plus controls on one line. The inline demo is shorter (245 px, or 220 px on narrow phones), with tighter exercise/rest card spacing; Expand keeps the larger demonstration available. Demos extend 36 px into the muscle-label area to use the transparent space, with the title and muscle text kept above them; missing/failed demos retain the ordinary layout. Suggested weights have no extra helper sentence; First time: start light remains when no weight is available, and previous sets are available through **Workout menu > Last time**. The reference card lists each previous set for the current exercise, including its weight and reps or seconds, or explains when no previous sets exist. Opening and closing it preserves the current set and running rest timer. On exercise and rest screens, the main action sits inside the same lower panel. For regular exercises, Up next appears only when viewing the last set; it is omitted from earlier sets and rests. Paired sets rely on the A/B timeline instead of repeating next-move text below the main button. The exercise-complete screen still shows the next station. The menu names the current exercise or guided move above the actions. During a workout, How to opens a focused sheet with the existing cue, expandable Form tips and Exercise details, pain warnings, and Back to workout. The library retains its full guide and demo controls.

**Swap exercise** first shows three Suggested swaps with similar movements and your equipment/preferences, then three Same muscles options. See more expands either group. Search covers the whole catalogue immediately; Browse all also offers muscle/equipment filters. Other equipment and existing limitation cautions remain visible. Select an exercise to review its instructions and its demonstration, then choose Use this exercise. During a workout, it changes today's remaining sets; Also update my plan keeps the replacement for future sessions. Completed sets remain logged under the exercise you actually performed. After an exercise is complete, update the plan for next time instead of replacing its recorded work. Outside a workout, swaps update the plan. No account or database migration is needed.

In **Workout menu → Adjust**, **Add a set** and **Remove a set** apply to this workout only. Saving **Planned sets** edits the target for future sessions as well. Both update the current workout’s completion requirement. Completed sets are preserved when reducing the target. Skipping an exercise still leaves its unfinished sets available to resume. Resetting an adjustment restores the default set requirement.

On dev, the shared one-card design also covers workout preview, exercise completion and the next station, warm-up/cool-down checklists, cardio choices, the end of cool-down, the workout list, and saved-workout summaries. Long previews scroll to the Start/Resume button without a sticky button covering exercises. The saved summary opens as a dialog with completed/planned sets, workout time and save status. **Done** sits above the collapsed **Next targets** section. A partial workout keeps its Resume option. Saved and finished summaries have no coach-message action.

Before a new superset, **Two moves, then rest** names exercise A and exercise B and explains the sequence. Tap **Start A** to continue. Paired exercise card headings read **Set 1A of 3** or **Set 1B of 3** to match the selected timeline stop. There is no separate A/B row or repeated exercise name inside the visible timeline; full exercise names remain in the heading, next-move guidance and accessible set labels. Working sets use **Log set**, and editing a completed set uses **Save changes**. A brief highlight follows the newly active timeline stop, with smooth centering from the prior scroll position. Browsing or editing sets does not replay it; reduced-motion preferences disable both effects. During rest, the screen names the move and round that come next. It omits the A/B row, repeated sequence explanation and Superset header label; only the progress count, timer, paired-set path and next action remain. An active rest uses **Ready**; a planned-rest preview keeps **Start rest**, which starts its timer. The repeated paired Up next line is removed. The rest timer extends upward beside its heading so the set timeline and main button stay aligned with the same exercise’s logging card, including when a history/start-light hint is present. All rest screens omit the redundant total-duration label and View / edit sets button; tap any set in the path to edit it while the running rest is preserved. Extra sets on one move continue with rest between them. Acknowledged introductions stay dismissed after reload; an older workout with logged sets continues without interruption. Swaps, skips, set edits and progression retain their existing behavior.

The cardio effort check-in now lets you select **Too easy**, **Just right**, or **Too hard**, then tap **Continue**. Choosing an answer alone does not apply the feedback; an unfinished selection is kept with the workout draft. These updates are on the test app only.

Persistent swaps change the plan from then on. A **today only** substitution or a change caused by another training place is different. Read the sheet before confirming. **Adjust** changes the slot's sets, range, rest, recovery, or working weight. **Reset adjustments** restores the app's default set/rep/rest/recovery targets for that exercise; it does not restore an earlier coach version or change the working weight.

## Warm-up and cool-down navigation on the test app

Each move has a compact card and a tappable timeline. Warm-up uses one continuous timeline grouped under **Cardio** and **Warm-up moves**, with individually visible cardio parts and named move stops. Cool-down uses the same layout with **Cardio**, **Walk** and **Stretches** labels above their steps; planned rolling or massage stays available under **Recovery**. The compact progress segments count those same steps. Warm-up headers identify the cardio part or warm-up move number; cool-down headers identify the current group. No extra section title is added. The full current move or cardio-part name appears above the card; running timers consistently say **Time left** inside it.

One **Ready** tap starts warm-up cardio; **Start cardio** on the optional post-workout choice starts that timer immediately. Both run continuously through their parts, with no additional Ready/start taps between them; the timer accounts for elapsed time across cardio parts after returning from the background. **Ready** still starts individual timed warm-up moves, the separate cool-down walk, recovery moves and stretches. Rep-based moves go directly to their read-only target and **Done**. There is no automatic 10-second preparation countdown. Timed moves retain their durations and side-switch gaps. **Done** completes the current side/part or rep-based move. Pause/resume has its own small control. The timeline and main button stay in place between Ready and running states. A quiet **Next: [move name]** line is always visible below the primary button, including Ready, paused and rep-based moves. During cardio it names the next cardio part; the last warm-up move names the first unfinished working exercise; the last cool-down move points to Finish workout.

Tapping another move pauses an active timer and preserves its remaining time and side/part. Return to it and choose **Resume**. These checkpoints survive reload. Completed moves retain their completion color; revisiting one waits for Ready before repeating it. **How to**, **Show as a list**, **Pause workout**, and workout-list navigation also preserve the current timer. Skip this move, sound and list view are in the top-right menu. Skipping does not mark a move complete. Tapping another part of the same running cardio starts that part immediately, during either warm-up or cool-down. A paused cardio timer stays paused when changing parts or adjusting its time. Choosing a part before starting cardio still waits for Ready.

During warm-up and cool-down cardio, **+15** adds 15 seconds to the current part's countdown and **−15** removes 15 seconds, matching the rest timer. These controls do not rewind or seek through earlier parts. Removing all remaining time completes the current part; cardio continues to its next part, or reaches its usual completion/effort check-in. Adjusting while paused keeps the timer paused, including when moving into the next cardio part.

The existing optional-cardio choice, effort check-in, working-set start and Finish workout flows remain. Lighter weighted warm-up sets keep their separate weight controls. No new warm-up/cool-down exercises or equipment requirements are introduced.

## Progress and programs

On the test app, **Restart at week 1** resets the recommended order and weekly counts. Older sessions and personal records stay in history. After finishing the first recommended workout, the next one should appear even after reloading.

On the test app, **Progress > Sessions** lists each workout's date, name, duration and exercise count. Partial workouts retain their partial label and completed/planned set counts. The two-line header combines the date, duration and exercise count beneath the workout name. Tap **View** or anywhere on its header to open it; **Hide** closes it. Each exercise shows numbered set tiles in three columns, wrapping extra sets onto another row. Loaded sets show weight above reps or seconds; unloaded sets show their reps or time. Bodyweight exercises distinguish added weight, and applicable exercises identify per-hand weights and per-side results. **Plan & progression** keeps the original targets, program/week and progression notes available without mixing them into the recorded results. The plan-notes disclosure and **Delete** share a footer. Members can delete a session after confirmation; coach preview remains read-only. The progress chart remains above the session list.

On the test app, Progress also has **Exercises**, with name search and **All / Upper body / Lower body** filters. Open an exercise to see its past workouts and numbered set tiles, newest first, plus **View exercise trend**. **Exercises behind this score** opens that same list, clears any search/filter hiding the chosen exercise, expands it and scrolls to it.

**Progress** opens on **Overall**. Choose **Upper body** or **Lower body** to narrow the score and graph. Until one exercise has four comparable sessions, you’ll see **Building your baseline**. Your logged sets are available in **Sessions** and **Exercises** right away.

Your **Progress score** appears once an exercise has four comparable completed workouts. Each qualifying exercise counts equally. The first two results set its baseline of 100. The median of the latest three measures recent performance. The score tracks your own recorded exercise performance. Partial workouts and movements without a comparable result stay in history and are excluded from the score. Overall includes core and mixed work. Adding or deleting history can change the graph and contributing exercises. See [the calculation rules and verification limits](HISTORY-PROGRESS-2026-11-12.md).

Programs last six weeks, measured from the program start date. Targets depend on experience, goals, completed work, and difficulty feedback. Beginner/returning users have easier introductory weeks; older beginners can have a longer easing period. The app offers later check-ins and suggestions to adjust workload.

Today tracks workouts this week and your six-week program. The week count moves forward at the end of a week or when you complete that week's schedule. After week six it stays at **6 / 6 weeks**.

After six weeks, **Start the next program** appears above the workout on Today. Starting is optional. Settings also lets you start early, restart week one or return to your previous program. Exercise progression carries forward and your variety setting controls which exercises change.

Finish or explicitly discard an open workout before changing programs. Saved partials can be resumed. If a previous program has an unfinished workout from an older version, choose **Recover previous workout**, confirm, then resume on Today. Recovering brings back the earlier exercises. Completed workouts and weights stay saved. If you’ve already logged workouts in the newer program, its dates and workout order stay in effect.

Weekly weigh-ins are optional and can show a trend while hiding the number. A saved weigh-in also updates the body-weight setting used by starting-weight suggestions.

## Saving, changing devices, and backups

The app saves a browser copy and, when signed in/connected, syncs to Supabase. On dev, normal saving and syncing are silent. A pressable banner at the top of the window, including during workouts, appears only for device-save failures, unavailable/offline account sync, failed sync, or conflicts. Tap it to open the existing sync window for details, **Retry sync**, or conflict recovery. It disappears when the problem clears; the brief wait before a normal upload does not show a warning. A device save is separate from account sync; a storage failure requires keeping the page open and copying a backup. Coach messages, invites, and other network actions are not a durable offline outbox.

On dev, sign in to the same account on another device to retrieve its data. Independent workout entries are combined. If both devices change the plan/settings/active workout, or edit the same history entry differently, saving pauses with **Review sync conflict**. Tap the sync banner, copy both versions if needed, then choose **Keep this device’s version** or **Use account version**. The choice applies to conflicting data; independent workouts are retained and deleted workouts stay deleted. Plan/settings/progression are chosen together, not merged field by field. You can decide later and keep working locally, but cannot sign out until the conflict is resolved.

The latest resolved conflict remains available through **Profile & settings > Account & data > Sync status > Copy last conflict recovery** until another conflict is resolved, you switch accounts, or sign out. Keep a private copy before those actions if needed. The first sync after upgrading may ask you to choose between differing older device/account copies because no shared baseline was recorded previously.

Use **Profile & settings > Account & data > Backups > Download backup** on the test app to keep a personal copy. **Restore my backup** checks the pasted backup and compares the current and incoming workout counts before you confirm. Missing history is rejected. A valid backup containing zero workouts can still replace all history.

Choose **Download current backup** before loading a replacement if you want a way back. This is a manual download. For a signed-in or remembered account the replacement can sync on reconnect and remove workouts missing from the backup on other devices. Explicitly restored account workouts receive new IDs. An ordinary reconnect does not recover deleted history. Keep backups private.

Changing lb/kg converts working weights, previous sets, historical set/planned weights, body weight, weigh-ins, and active/saved drafts. Display values are rounded to two decimals; stored conversion values retain more precision. Version 6 records units explicitly. Legacy values are assumed to use their saved profile unit: incorrect unit switches made before this fix cannot be reconstructed automatically. Historical free-text progression notes retain their original explicitly written units.

Sign-out flushes queued and in-flight changes before clearing the local cache. If syncing fails, sign-out stops and the device copy is retained; retry sync and keep a backup if problems remain. Signing out clears the cached plan/history from that browser. It does not delete the account.

On dev, **Profile & settings > Account & data > Delete my account** permanently removes the login, plan/settings, workouts, and coach messages. Copy a backup first if wanted, then type **DELETE** and confirm. Cancel is focused initially. A sign-in within the last ten minutes is required; if asked, cancel, sign out, sign in again, and return to the deletion screen. Paused and not-yet-invited accounts can also delete from their account screen. Coach and owner accounts must arrange deletion with the app owner. Joining again requires a new beta invite.

App feedback remains in the private tracker and historical records to help improve the app. Reports sent with the name-and-ID notice retain those two details in the private tracker after account deletion. Earlier unattributed reports stay unattributed; historical database records lose their profile/workout links on deletion. Text and screen/device context remain and may identify the sender; contact the app owner to request removal of retained feedback. Successful deletion clears this browser's account copy. Other devices can retain offline copies until they reconnect; a connected current dev client removes its copy when account sync confirms the account is gone. Backups copied elsewhere are not erased.

## Feedback and coach tools

On the test app, **Mark done** and replies cover member messages you have viewed. When you are reading older messages, a new arrival stays in **Needs reply** until you view and resolve it.

After making plan edits, review **What’s changing**. **Discard** also clears draft changes to focus, custom days, light activity and rest days. During a member’s workout, independent changes can wait together. **Needs review** means an earlier update overlaps with this one or the member's plan changed. Undo the overlap or wait for the member to sync, then reopen their app and review the plan again. If a send is unconfirmed, retry in the same preview.

On the test app, suggested weights display in the member's current units. Saving other plan edits leaves the original suggested weight intact, even if the display has been rounded after switching between pounds and kilograms.

Approved signed-in users can choose **About the app** (the private feedback tracker) or **To my coach** (their assigned coach's conversation). The Feedback form includes your account display name and account ID in the private GitHub issue, along with the loaded version/build and screen/device type. People and agents with tracker access can see these details. Email, other profile details and workout records are excluded. A missing name is shown as **Name not set**, with the verified account ID retained. Older forms/reports keep their original attribution. Leave out personal, health and login details. A failed send keeps its draft during the current page session; an unchanged retry reuses its report ID. **Saved for delivery** means the server has retained it and will continue delivery even after the app closes. Unsaved drafts do not survive reload/sign-out.

The duplicate app-feedback admin inbox and its unread/done controls are retired. Review, label, prioritize and organize reports in the private [GitHub tracker](https://github.com/knitko95/strong-start-feedback) or [review board](https://github.com/users/knitko95/projects/1). The owner approved production attribution and the cleaner report format after dev testing. Reports show feedback, name and app version first; account ID and diagnostics expand under **Technical details**.

Production coaching threads are visible only to the member and their assigned coach. On dev, the assigned coach, their lead-coach supervisors and organization admins can access the conversation. **Who can access this conversation?** lists the current names and roles, and each message identifies its actual sender. Read receipts mean that the member or someone on the coaching team has read the message. Accounts without an assigned coach show that no coach is linked; the app does not choose one automatically.

The compact **Your coach** card in Settings is the everyday entry to messages. Today shows a coach card only while there are unread incoming messages, including new plan-update notes. Opening the conversation clears its unread badge; **×** also marks the currently shown messages read without deleting them. Older notes are kept in the conversation. Existing imported plan notes start as read. The former always-on Today plan-note card is replaced for signed-in users.

Coach accounts do not show the member-facing **Your coach** cards or **To my coach** feedback option. Their Feedback sheet goes directly to **About the app**. They still read and reply to their clients through **Your people > Messages**. This follows coach membership, including accounts that also hold the app-owner role; app-owner membership alone does not hide member features.

The conversation opens over the current screen. **Done**, **Back**, or **Back to workout** returns to it without changing workout sets or pausing a running timer. Bottom navigation is hidden while messaging. The input starts on one line and grows as you type; tags are optional behind **Add tag**. A member message can include the workout reference displayed below the input. Draft message text survives closing and reopening a thread during the same signed-in page session; it is not an offline outbox and does not survive reload/sign-out/account switching. A failed send retains the text for retry, and unchanged retries use the same message ID to prevent duplicates.

The dev keyboard-layout correction keeps the reply area above the on-screen keyboard and removes extra Home indicator padding while typing. The underlying page is locked until the thread closes, then returns to its previous scroll position. This addresses the reported iOS Home Screen gap; confirmation on a physical iPhone remains pending.

Coaches use **Your people > Messages**, with **Needs reply** and **All** filters. Reading clears **new** but does not clear **Needs reply**. A reply or **Mark done without replying** resolves received messages through the version opened by the coach; a newer incoming message still needs attention. Sending a message does not edit the plan. Plan-update notes appear when sent; plan application still waits for an active or paused workout to end.

**Take a break (owner decision Dec 14, 2026).** Go light has a fourth kind, `pause`: no workouts until the end date; Today shows an On a break card (Change, I’m back, or do the workout anyway). It ends like any light stretch, so `block.start` moves on by its whole weeks and the program picks up where it left off. Coaches can send a break in a plan update (`light.kind` `pause` is accepted by `commit_account_changes` from migration `20261214210000_coach_light_pause.sql`).

**Body-weight rep ladder (owner decision Dec 11, 2026).** Each body-weight step has a start, an increase and a goal (`BW_MOVES[k].steps[i]`: easier steps 3 × 6 +2 to 12; full push-ups, dips and hanging leg raises 3 × 2 +1 to 12; pull-ups and chin-ups 3 × 1 +1 to 8; slow negatives 3 × 2 +1 to 6; single-leg squats 3 × 2 +1 to 8 per leg; holds 10 s +5 to 30 s). Finishing every set raises the target; the goal in all 3 sets two workouts in a row moves up a step, and on the last step makes the move a regular exercise (`state.moves[k].grad`), the only point where weight is suggested. Repeated steps of the full move were merged (saved-data migration `v:3`). The steps sheet (`mvSheet`) opens from **How … progress** on the workout summary. After a ladder step the exercise-done screen asks how it felt (Too easy / Just right / Too hard); Too hard adds no reps and doesn't count. Steps that add 1 rep at a time need the goal 3 workouts in a row (`mvNeed`), others 2; then the app asks **Ready to move up?** (`state.moves[k].ready`, Move up / Not yet) instead of moving automatically. Steps never suggest added weight. Test: `scripts/test-bw-ladder.cjs`.

**Remove superset (owner request Dec 11, 2026).** During a workout, **Remove superset** (a link on the superset intro, and a row in the ⋯ workout menu on either paired move) makes that pair two regular exercises for this workout only: each gets its normal rest, done sets stay logged, and the plan is unchanged. The draft records the pair's moves in `d.unpair`; `dSlots()` gives them their own groups before `finalize()`.

**Profile photos (owner request Dec 9, 2026).** Anyone signed in can add a profile photo on the first setup step or from **Profile & settings › Your profile** (Add photo / Change / Remove). The app crops it to a square and shrinks it to a 256 × 256 JPEG before saving it in `profiles.photo`. It replaces the round initial in coach messages (thread header, Messages list, Your coach cards, plan-update card). Every account is asked once with an **Add a profile photo** pop-up the next time it opens the app signed in, away from setup and workouts; showing the pop-up records `profiles.photo_asked_at`, so closing it or choosing **Not now** does not bring it back. In a conversation, a coach can tap the member's name or photo to see their profile: photo, email, primary coach, workout counts, **Open their app** and **Check-in**, plus their setup details (age, gender, body weight, level, goals, focus, workouts per week and length, limitations) read from their saved app; **‹ Messages** returns to the conversation with the typed reply kept. Photos are read through `profile_photos(ids)`, which only returns the caller's own photo, members they coach, and their own coach or coaching team (migration `20261210020000_profile_photos.sql`).

On dev, messages, unread badges and reply status update automatically while the app is open and connected. The latest outgoing message shows **Sent** after it is saved, then **Read** after the recipient opens the conversation or marks it read. As requested, dismissing the Today card with **×** also marks those messages read and updates the sender's receipt. No Delivered status is shown. Reading stays separate from the coach's Needs reply status.

Live arrivals preserve the draft, focus and cursor. If you are at the bottom, the conversation follows new messages; if you are reading older messages, it stays in place and offers **New messages ↓**. New arrivals fetched while you are reading older history are not marked read until you return to the bottom. **Reconnecting…** or **Offline** indicates a connection interruption; the app catches up when connected again, with a 15-second foreground check as a fallback. **Refresh** remains available. Backgrounded pages stop the live subscription; these updates do not create phone notifications.

On dev, the old copy-and-text progress report flow has been removed from Progress, program completion, and workout instructions. Once a signed-in person's workouts have synced, their coach can review them through **Your people**; no separate report is needed. Personal backups remain under Settings. This cleanup is awaiting approval for the live app.

For a coach, **Profile & settings > Manage your people** shows approved people's activity, pending updates, messages, and invites.

On dev, organization tools open from **Profile & settings**. Coaches see **Your people**, lead coaches see **Your coaching team**, and organization admins see **Your organization**. A coach sees their direct members; a lead coach also sees members of the coaches below them in the reporting chain; an admin sees all members in their organization. Coaches appear separately in **Coaches**, without sharing their own personal training. Creating and redeeming a member invite establishes the primary-coach assignment. Unassigned accounts are not adopted automatically.

Organization admins use **Coaches > Edit access** to choose **Coach** or **Lead coach**, set **Reports to**, and separately enable **Organization admin**. **Review changes** shows the access change before confirmation. Another admin must promote your own coaching role. The final admin cannot be removed, reporting loops are rejected, and a lead coach's reporting coaches must be reassigned before demotion. App-owner access is separate and is not granted by this screen.

**Add coach** promotes an existing approved member of the organization who has Google sign-in. It does not create a login or send an email. The person's saved plan and history remain on their account as private staff training; unapplied member-plan updates are cancelled on promotion. Admins can then assign a lead role, reporting line or admin access. Each coach belongs to one organization in this version.

Admins can choose **Change coach** on a member. The confirmation explains that the member keeps their plan, history and conversation; access follows the new primary coach and reporting team, and queued, unapplied plan updates from the previous team are cancelled. An old coach who remains an organization admin or supervisor still has that role's access. **Activity** shows the latest 30 role, reporting, assignment and account-management changes to admins only.

- **Invite someone** creates a one-use link. Copy/share it deliberately with its intended recipient. A waiting invite can be cancelled.
- **Open their app** loads a person's plan/history into a temporary coach view. The banner identifies whose app is being viewed. Edits are not saved automatically.
- On the member's Plan, **✎ Edit plan** opens edit mode (owner design Nov 19, 2026): a pinned bar shows the change count with **Undo**/**Redo** and **Done**; tap days on/off (or Days change with a number of days), pick workout length and split, **Rename** workouts, and open a workout to Adjust or Swap exercises. Any coach change (including Adjust/Swap/level elsewhere) turns edit mode on. **Done** opens the send sheet: what's changing, optional note, Send changes / Keep editing / Discard all changes. **Back to my app** with unsent changes opens the same sheet (Send and leave / Discard and leave). The list and note become the plan-update message; the member's app applies the update the next time it saves with no workout in progress. View mode shows the days, only the current split and an unboxed workout list. Profile, equipment and working weights stay view-only.
- In edit mode (dev, Nov 19, 2026), hold a workout or exercise (or press its grab handle) and drag it; a dashed **Drop here · becomes …** spot shows where it lands. Arrow keys on a focused handle also move it. Each exercise has **More** (superset with the next move, or remove) and each open workout has **+ Add exercise** (Library moves that fit the member's equipment). An edited workout keeps exactly the chosen moves; a longer or shorter workout length then only changes sets and rests for it.
- **Muscles this week** (formerly Balance this week; coach view and people coaching themselves) opens like the other Plan sections, with a closed summary such as "3 on target · 5 building · 2 not enough". Its sets chart shows ten main groups (chest, back, shoulders, biceps, triceps, core, glutes & hips, quads, hamstrings, calves); tap one for its parts (upper vs middle/lower chest by name: incline = upper; lats/upper back/traps; front/side/rear delts; abs/obliques; glute max/glute med/inner thighs). Sets count with `countOf()` (owner-approved Nov 20, 2026 after an independent audit): main muscle 1 set, support ½, stabilizers 0. Lower-body moves follow movement-pattern defaults as the app teaches them, with listed exceptions (e.g. back squat, box squat, Bulgarian split squat and high step-up count glutes as main; Cossack and sumo count inner thighs as main). Jumps, throws, slams and battle ropes count nothing; swings, snatches, push press and clean-and-press count half. Abs/obliques count only from direct core moves; planks, dead bugs, Pallof presses, halos and carries are listed as core stability work. Core with stability work and under 4 sets reads **Stability only** (green; amber with a tip and + Add for Build muscle). Bulgarian split squats (taught upright) count glutes ½; the Forward-Lean Bulgarian Split Squat and Forward-Lean Reverse Lunge (added Nov 20, 2026) count glutes as main. Focus extras use only moves whose main muscle is the focus (core holds as a last resort) and skip harder moves for Just starting/Getting back into it. For Build muscle or Lose weight goals: Not enough (<4), Building (4–9), On target (10–20, focus muscles 15–25; these ranges are coaching choices built on ACSM 2026’s ~10 sets a week, not ACSM numbers), High volume; for other goals it checks each muscle is trained twice a week. Only Not enough offers **+ Add**, which opens a sheet with the weekly-set change, up to two preselected days that suit the muscle (tap to leave one out), three suggested moves and **See all**. If a day would run long, rests are shortened only down to the goal's floor (strength main lifts 2:00/1:30, other main lifts 1:15, accessories 0:45); if they are already there, the sheet says the workout gets longer instead. Self-coached members get the same sheet (owner decision Nov 20, 2026). **How are targets set?** explains counting, labels, the person's goal, a beginner note for Just starting/Getting back into it, the everyday-training scope and sources (ACSM 2026, Pelland et al. 2026, Schoenfeld et al. 2017). Owner decisions Nov 19–20, 2026.
- **Heads up** popup (dev, Dec 9, 2026): when a coach's edit, or a member's in Edit plan, leaves a muscle group under its weekly minimum, the popup names it and offers **Add [move] to [workout]** (swaps out a move from a group with sets to spare, or adds one if the workout has room), **Undo the change** or **Keep my change**.
- **Adjust** lets a coach **Suggest a weight**; the member sees a green **Coach: try 25 lb** tag and keeps control of their working weight.
- **Your private notes** sit at the bottom of the member’s Plan. On the test app, **Since you last looked** shows recent activity separately and keeps the last summary available. Existing note text stays intact. If saving fails, your edits remain in the current preview. **Review copies** lets you compare another tab’s saved version with your draft before choosing what to keep.
- The member's Today shows the update after it applies: what changed, the coach's note, **See my plan**, **Reply** and × to close it. Renamed workouts show a green **Renamed** tag on Plan.
- **Focus areas** (#154, dev Nov 20): Profile & settings › Focus areas, up to two of Glutes, Legs, Chest, Back, Shoulders, Arms, Abs and core, or Keep it balanced. Legs means quads, hamstrings and calves; Glutes is separate, so choosing both adds one of each extra without overlap (owner decision Nov 20, 2026). Moves not done yet switch to versions that work the focus harder, and days that train a focus add one extra move (a part of the area the day misses first) before the core extras; time limits trim it like other extras. 2 days × 30 minutes shows a short-time warning. Coaches set it in Edit plan; it's sent only when changed and marks it set by the coach, which locks the member's choice while they have a coach. The setup question is not added yet (owner wants to discuss setup paths first).
- Members can choose **Remove my coach** in **Profile & settings**. They coach themselves (Plan › **✎ Edit plan** with **Save**, the balance card and the same warnings), keep their plan, history and messages, and can **Rejoin** anytime. The former coach loses access to the app, keeps the conversation tagged **Former client** and can use **Invite back**; the member's thread offers **Ask … to coach me again**. Unapplied coach updates are dropped. Organization admins still see these members under **Without a coach** and can open their app (**Admin view**). The confirm sheet says the Strong Start team can still view the app for support: update the privacy policy before this reaches production.
- Either person can **Delete this conversation from my app** (in **Who can access this conversation?**); the other person keeps their copy and new messages bring the thread back.
- The recipient applies pending updates after opening/syncing when a plan exists and no draft is active. A paused draft also postpones application. On dev, the changed plan and its acknowledgement are saved together; an interrupted save is retried without consuming an unsaved update. **Back to my app** restores the coach's view and discards unsent preview edits.
- Coaching unread status clears when an individual thread is opened, while reply status stays separate. App-feedback lifecycle and priority are managed in GitHub.

App owners can manage eligible non-staff accounts from Your people. **Disable** preserves data and pauses access; **Turn back on** reverses it. **Delete** permanently removes the account and related workout/plan data after typing the person's name/email. Staff/self-deletion are guarded. App feedback remains in the private tracker and historical records. Older records lose their profile/workout links; report text can still identify someone. Do not use deletion as a test.

On dev, account management requires organization admin access to that member. Admins can disable, reactivate or delete eligible non-staff members of their organization. Existing app-owner membership alone does not grant these organization permissions.

See [architecture](ARCHITECTURE.md) for permission boundaries and [the review](REVIEW-2026-11-11.md) for outstanding reliability/validation work.

## Dialog accessibility

Dialogs have accessible names, place focus inside on opening, keep Tab/Shift+Tab within the dialog, and close with Escape. Closing restores focus to the opening control (or a nearby page heading if it no longer exists). The underlying page is temporarily inert. Confirmation dialogs initially focus Cancel. On the test app, dialogs allow pinch zoom and retain safe-area spacing.

## App versions and release notes

On the test app, a tiny version label at the bottom of Settings opens release notes when tapped. Release notes are also available beneath the sign-in form. The notes open as a compact history with each version expandable. The build label identifies the loaded copy, including an older tab or offline copy, and distinguishes Testing from Live. Version tracking starts at **0.1.0**; earlier releases are not reconstructed.

The **About the app** feedback footer shows only the short version, such as **v0.2.0-dev**. Main builds have no suffix; named test variants can use suffixes such as **-dev-noir**. The private issue preserves that copy's version/build and screen/device context; the server supplies the environment and acceptance timestamp. Older imported feedback keeps unknown versions as unknown. Agents record addressed versions and verified deployment evidence in the issue. Marking a report complete or moving a board card never claims a live publication.

The scoped feedback delivery/admin-inbox release was approved and published as `92bd527` on November 13, 2026. Production retains its previous exercise assets and UI; unrelated development version UI, animations and references stay on dev. The private tracker records live verification. Legacy Pages feedback uses the canonical authenticated API; dev retains its own backend, token and namespace. No Supabase migration or account/data mutation was applied.


Approved pose demonstrations (all owner-approved entries in `exercise-guides/poses/catalogue.v1.json`) are enabled for development and production since Nov 20, 2026 (owner request), including the Today list play button. The 3D animation drafts stay development-only. New exercises get a 3D draft scene copied from their closest movement until they're authored; their pose demos go through the review queue.

During a workout, the workout list (Nov 20, 2026, owner-approved) lets people drag not-started exercises (⠿) to reorder, use **More** (Swap for template moves, Move to the end, Remove from today's workout) and **+ Add exercise** (body-part chips, suggestions for what the week is light on, search). Additions go after the current exercise; workout-only additions use draft-only `w.N` keys in `state.draft.adds`. People without a coach can choose **Just today** or **Every week** (Every week uses the plan's custom add/remove); people with a coach change today only. Logs mark added entries (`added:true`) and removed names (`removed`); history shows 'Added during this workout' and the coach's Since you last looked lists them.

Plan rows in every view show `demoThumb()`: the approved pose demo's still when one exists (via `hydratePreviews`), otherwise the muscle diagram; tapping opens How to. `shared-guides.js` shows approved pose demos in every environment where the pose catalogue enables them; 3D drafts stay development-only.

**Superset ideas** (Nov 20, 2026): in Edit plan (coaches and people coaching themselves) and in the workout list, next to + Add exercise when good pairs exist. `ssIdeas()` suggests up to three pairs of single moves whose main muscles don't overlap (and neither's main is the other's support), that `canSuperset()` allows, excluding power moves and, for strength goals, main lifts. Time saved ≈ sets × rest. Plan pairs use the custom `pairs`; workout pairs change today's draft only. Members with a coach also get it on their own Plan (owner decision Nov 20, 2026); their pairs are tracked in `state.memberPairs` (undo per workout) and the coach sees them in Since you last looked (custom pairs are in the snapshot) and in history (`l.paired` for workout-only pairs).

## Choose each day (0.38.0)

Settings › Workout split › **Choose each day** (`settings.split = 'custom'`, `settings.dayTypes` = one type per workout) lets a person pick each workout's focus: Full body, Upper body, Lower body, Push, Pull, Legs, Glutes & hamstrings, Chest & triceps, Back & biceps, Shoulders & arms, Abs & core. A type picked twice uses its next version (Upper A / Upper B; up to four full-body days); types with one version can be used once. The one-area days use the `xtra` template slots (second chest, triceps, biceps, side-delt, second pull, extra core picks), filled automatically for existing plans. Workout length still sets the number of exercises. Without an Abs & core day, core work stays mixed into the other workouts. Coaches see the member's chosen days in the split label; the coach split editor still offers the standard splits only.
