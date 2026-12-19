# EVERBLOOM — A Garden Beyond Time

An interactive, fully procedural 3D enchanted garden built with React Three Fiber.
Every petal, seed, leaf, blade of grass, cloud, star and sound is generated from code. There are
no models, no flower textures and no audio files.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
```

Add `?q=low`, `?q=medium` or `?q=high` to force a quality preset. You can also change it from
the settings menu in the dock.

## The experience

**Cinematic mode**: a 35-second film in five chapters:

| | Chapter | What happens |
|---|---|---|
| I | The Awakening (0–6.5s) | Darkness. A golden mote appears, others spiral in, a sunflower bud swells and unfolds, and light floods the valley as the camera cranes away. |
| II | The Golden Garden (6.5–12.8s) | Aerial reveal at golden hour, light shafts and pollen, then a glide down and an orbit around a giant sunflower. |
| III | The Blooming Moment (12.8–18.8s) | A wave of blooming rolls out through the beds. Petals lift into the air and the lens goes macro with shallow depth of field. |
| IV | The Magical Transformation (18.8–25.2s) | Sunset over the lake: gold, then rose, violet and blue hour. Stars, the moon, glowing sunflower hearts and the first fireflies appear. |
| V | The Grand Finale (25.2–35s) | The camera rises over the moonlit garden as fireflies gather and write **FOR YOU** inside a glowing heart. |

**Explore mode**: wander the garden path at your own pace.

- **Scroll / hold W S or ↑↓ / touch-drag**: walk along the path, with momentum so the camera glides
- **Mouse**: the view leans gently toward the cursor, and nearby plants bend away from it
- **Drag (with a little fling inertia) / hold A D or ←→**: look around
- **Click a flower**: the camera flies in and a botanical card appears. **Esc** or scroll returns you to the path.
  **Find a new flower** on the card takes you to a species you haven't met yet.
- **Herbarium (B)**: all 18 species. The ones you have met are saved between visits; click any
  entry to be guided to the nearest one.
- **Sky**: Day / Sunset / Night presets (1 2 3), or drag the sky slider for any moment in between
- **Photo (C)**: saves the current frame as a signed JPEG
- **H** hides the interface, **?** lists every shortcut, **M** sound, **F** fullscreen, **E** switch mode

**Music**: in Settings → Music, choose any song from your device to loop under the garden (it
stays on your device). The site owner can also ship a default soundtrack by adding
`public/music/background.mp3`; only use music you have the rights to publish.

If the frame rate stays low, the garden steps down one quality preset by itself (never during the
film, and never after you choose a preset yourself).

## How it's made

- **Plant shader** (`src/shaders/plantMaterial.js`): patches `MeshStandardMaterial` so the GPU handles,
  per vertex, the opening of each petal around its own hinge (the bloom wave), wind bending and flutter,
  sun-tracking sunflower heads, back-lit petal translucency, night glow and hover highlights. A matching
  depth material keeps shadows in sync with the animated geometry.
- **Procedural botany** (`src/components/Sunflowers`, `src/components/Flowers`): sunflowers come in three
  levels of detail. Hero heads carry about 1,400 seeds in a Fibonacci (golden-angle) spiral, two rings
  of curved, twisted ray petals, green bracts that wrap the bud, and veined heart-shaped leaves. Fifteen
  more species each have their own geometry: rose, peony, tulip, lavender, daisy, marigold, wind-flower,
  pink cosmos, field poppy, cornflower, bearded iris, ball dahlia, foxglove, bluebell and forget-me-not.
  A per-vertex tint mask means only petals take an instance's colour, while stems, sepals and leaves
  stay green.
- **Instancing everywhere**: one draw call per species part. Grass is split into tiles so the camera
  frustum can cull them, and each tile is thinned with distance (distance-based LOD).
- **One sky model** (`src/shaders/sky.glsl`): gradient, sun, belt of Venus, clouds, stars, Milky Way
  and moon. The sky dome and the lake's reflections both use it.
- **Time of day** (`src/animation/environment.js`): a single scalar blends through colour keyframes for
  the sky, fog, light, exposure and grade, so day turns into night continuously.
- **Direction**: a GSAP master timeline (`src/animation/cinematicTimeline.js`) drives shared state, and
  the camera director (`src/animation/cameraDirector.js`) follows a shot list with time-aware Hermite
  splines, so its velocity stays continuous.
- **Sound** (`src/components/Audio/audioEngine.js`): Web Audio synthesis of wind, birdsong, crickets,
  an evolving ambient pad and glass chimes cued by the story. Audio starts only after the visitor clicks.
- **Performance**: quality presets, adaptive DPR, frustum-culled grass tiles, no per-frame React state,
  and resources are disposed on unmount.

## Structure

```
src/
  animation/     cinematic timeline, camera director, environment (time of day), bloom clock, events
  components/
    Audio/       synthesised soundscape
    Camera/      camera director component (cinematic + explore)
    Creatures/   butterflies, birds
    Effects/     post-processing & grade
    Environment/ sky, terrain, water, grass, trees, mountains
    Flowers/     species geometry, instancing, picking, botanical notes
    Lighting/    environment controller (sun → moon key light, hemisphere, fog)
    Particles/   pollen, petals, fireflies & the finale message
    Sunflowers/  sunflower geometry & variants
    UI/          intro, HUD, overlays, experience orchestration
  scenes/        the five chapters (timeline segments + scene-specific elements)
  shaders/       GLSL: noise, wind, sky, plant material, uniforms
  store/         Zustand store + mutable per-frame state
  utils/         seeded random, noise, geometry builders, performance presets
  world/         terrain height field, lake & path, seeded plant layout
```
