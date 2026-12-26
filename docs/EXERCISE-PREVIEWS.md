# Exercise recognition tiles

On development, a movement has one reviewed zero-based `preview.frame`. The Exercises tab displays it at 46 px, Plan at 52 px and Today and expanded Other workouts at 88 px. Tap the library row or workout preview to open the instructions. Tiles stay still. The list requests small WebPs near the viewport and keeps a bounded decoded-image cache. It never needs the rest of a demonstration to display a tile.

Choose the pose that shows the working position, silhouette and equipment most clearly. A hold uses its final pose. Existing selections include Goblet Squat frame 1, Barbell Bench Press frame 0, Dumbbell Overhead Triceps Extension frame 0 and Dead Bug frame 0. A different frame, timing or playback needs a new review. A previous approval belongs to its original version.

Run `node scripts/build-pose-tiles.cjs ID` to derive the selected thumbnail and `node scripts/build-pose-tiles.cjs --check ID` to verify it with Playwright and Chrome. Omit the ID to check the full catalogue. The shared `pose-format.js` measures all pixels whose alpha exceeds 32. This keeps the visible athlete and equipment inside `preview.bounds` as left, top, right and bottom pixel coordinates. It centers the result in a square with 1.1 times the length of the longest edge, preserving aspect ratio. Each transparent 192 px derivative is stored by content hash under `poses/tiles`. Original demonstration frames retain their framing.

Compare the exact selection on light and dark surfaces at all three sizes. Check the identity and equipment, clipping, contact points and clarity against the [visual specification](pose-authoring/visual-spec.md). Verify activation, filters, warnings and single-tap access at narrow phone widths. A missing, offline or corrupt image leaves a muscle diagram on Plan and Exercises, or the neutral demonstration control on Today. The exercise name and instructions stay usable. A fallback counts as a coverage gap.

Preview data belongs to the public media catalogue. It never changes a saved workout or account. See [integration and correction instructions](pose-authoring/integration.md).
