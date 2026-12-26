# Visual specification

Version 2, December 26, 2026. Preserve the original approved artwork. Check every demonstration with the [athlete references](athlete.md), the current source notes and the exact movement in [coverage](coverage.md).

## Identity and realism

Supply the three pinned images and current athlete sheet to the image tool. Match face, age, athletic build, high brown ponytail, dark teal racerback top, fitted charcoal leggings, gray trainers and pale soles. Check seams, skin texture, hair and plausible lighting without plastic surfaces, posterized shadows or a pasted-on face. Compare back and side views to the corresponding original. A text description alone is insufficient.

Use true transparent alpha. Keep the full person, contacts and essential equipment on the canvas. A wall sit needs a discreet supporting plane. A hanging movement needs a visible bar and credible support. Avoid distracting gym scenery, text, arrows, logos, color highlights and painted checkerboards. Use a suitable landscape or portrait canvas if a square would clip or shrink the movement.

## Decide what moves

Choose the view that reveals the identifying joints, grip and equipment at phone size. Write two exercise-specific lists before generation.

- **Fixed regions** include the camera, lens, canvas, scales, lighting, equipment frame, fixed contact points and stable body areas.
- **Moving regions** include the necessary joints, muscle contours, clothing folds, moving supports, loads, cables and shadows. Preserve realistic weight transfer. A squat needs trunk and hip travel. In a bench press, keep the feet, bench and supported body registered. A machine may move the seat, handles, footplate or a combination. Confirm its mechanism before choosing.

Use one base image, then targeted edits anchored to it. Reuse an identical file whenever the athlete returns to exactly the same pose. Compare each adjacent pair and the loop boundary by blinking and overlaying them at the same scale. Examine fixed edges for drift. Avoid stretching limbs, rotating the entire image, mirroring the camera or inventing motion with a crossfade. Pixel measurements can identify changes. They cannot validate technique.

## Choose the playback

| Movement | File order | Tile and reduced motion |
| --- | --- | --- |
| Clear hold or static stretch | `still` with one pose | Use that position for both. |
| Setup explains a hold | `hold` with setup, optional transitions and held position | Both show the final position. Playback reaches it once and stops. |
| Repeated movement | `loop` with two endpoints, usually 900 ms each | Choose the most recognizable frame. Reduced motion starts at 0. |
| Multi-step, alternating or combined movement | `loop` with distinct steps, both sides or directions and a clear return | Pick the clearest identifying phase. Check transitions into frame 0. |

Use the fewest distinct images that preserve correct form and make the movement clear. Before adding a third image or later phase, identify which change of direction, side, contact or sequence would otherwise be missed. Reuse an identical file when a pose repeats. For example, a rowing stroke can show catch, legs driving with arms straight, finish and hands clear of the knees on recovery.

Use 1 to 24 ordered poses and 100 to 3000 ms per frame. The timing describes the picture sequence only. The app never uses it for repetitions, set duration or rest. For compound movements such as jacks and high knees, show both actions. For a two-part stretch show each intended position and choose an accurate terminal hold. If the duration, direction or cues are ambiguous, resolve that before generation.

## Inspection at full size and as a tile

- Account for both arms, legs, hands and feet. Trace each limb across occlusions. Reject extra outlines, impossible joints, intersecting limbs, inconsistent finger counts or floating body parts.
- Inspect grips from forearm through wrist, palm, thumb and fingers. Check plate ellipses, grips, axes, straps, anchors and machine pivots against the chosen view. Verify stance, support and contact with every surface.
- Check the complete playback at normal size and with reduced motion. Look for drifting feet, jumping faces, moving fixtures, breathing equipment, floating loads or an unstable horizon. Inspect skin, fabric and silhouette edges on light, dark and checker backgrounds.
- Inspect the actual phone tile. The same pose and crop must work at 46 px in Library, 52 px in Plan and 88 px in Today. Confirm someone can recognize the variation and equipment quickly. Never crop hands, a hanging support, the ends of a bar or the extended foot to make a face larger.
- For defects, record the frame number, the athlete’s anatomical side and the viewer’s side. Keep an enlarged private crop and the protected regions. Use the [correction procedure](generator.md#correct-a-single-pose) and repeat [independent review](auditor.md).
