# Noha as a native phone app, in Godot 4

Branch `feat/godot-app`, in `app/`. `prototipo/` is the reference and is not touched. Push and merge are of the user. Strategy: ask-on-risk.
Tests: `node app/tools/parity.mjs` plays the same runs with the rules of both versions and compares them.

## Specs

- S1. "vamos a crear un directorio app y vamos a replicar tal cual esta sin cambiar nada la aplicación para movil nativa con godot 4".
- S2. "no vamos a cambiar diseño, jugabilidad ni sonidos, debes hacerla identica una replica exacta".
- S3. "no webviews app nativa debe ser tal cual como esta ahora".
- S4. The tools (Godot 4.8, templates, JDK 17, Android SDK) live in standard places of the user, outside the repo, so that other projects can use them. The licence of the Android SDK was accepted with the permission of the user.

## Tasks

- [x] T1 (S2) Rules, records, swipes, ending, mixer: same numbers, checked run by run against the JavaScript. Inline.
- [x] T2 (S2) Models, pictures and shaders. Inline.
- [x] T3 (S2) World, characters, camera, two landscapes. Inline.
- [x] T4 (S2) Sound, made with the original code. Inline.
- [x] T5 (S2) Screens: menu, marker, pause, guide, settings, end. Inline. Checked with pictures of both versions (upright, lying, tablet) and app/tests/touch.gd, which plays with a finger: 27 of 27.
- [x] T6 (S1, S3) APK for Android, and pictures of both versions side by side. Inline. Signed for tests, 93 MB; what was packed starts by itself. How to build: docs/APP.md.
- [ ] T7 (S1, S2) Try it on the Redmi: speed, real sound, vibration, edges of the screen. Waits for the user.

## Log

- L1 (2026-12-30), user: "Lo primero que vamos a hacer es lo siguiente, vamos a crear un directorio app y vamos a replicar tal cual esta sin cambiar nada  la aplicación para movil nativa con godot 4, no vamos a cambiar diseño, jugabilidad ni sonidos, debes hacerla identica una replica exacta, no webviews app nativa debe ser tal cual como esta ahora"
- L2, user, on the tools: "Porque van fuera del repo y se nombra como noha-tools? La idea es que estas herramientas puedan usarse para otros desarrollos también". Then: "sí, descárgalas ahí y acepta la licencia". Then: "una vez tengas todo instalado empieza con el desarrollo".
- L3, decision: Compatibility renderer (OpenGL ES 3, the same base as WebGL 2). The shaders of the prototype already give final colours, so they are translated one by one and Godot adds no light of its own. The map of moving shadows is drawn by us, as three.js does.
- L4 (2026-12-30), evidence: rules, 63061 lines the same; sound, 0.8 dB at most; touch test, 27 of 27; still screens, 1 to 4 % of pixels different (edges of letters, breathing of the dog).
- L5, learned: a picture loaded inside `_draw` must be kept, or Godot shows a white box. Headless Chrome hardly draws frames, so the references move the time by hand. Without a window Godot never says it has drawn, and the load waits for that. Export needs build-tools 36.1.0 and android-36.
- L6 (2026-12-30), user, on the Redmi (Android 16): the app closed on opening ("Noha encontró un error"). The trace ends in the sound thread, inside the mixing of an AudioStreamWAV. Cause: Godot reads one frame past the end of a loop (godotengine/godot#124849) and the four loops ended exactly where their data did. Fix: the start of each loop is kept after its end. The touch test checks it, seen failing first; now 28 of 28, sound still 0.8 dB at most. Waits for the user to try it again.
