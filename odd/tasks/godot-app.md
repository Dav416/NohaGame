# Noha as a native phone app, in Godot 4

Branch `feat/godot-app`, in `app/`. `prototipo/` is the reference and is not touched. Push and merge are of the user. Strategy: ask-on-risk.
Tests: `node app/tools/parity.mjs` plays the same runs with the rules of both versions and compares them.

## Specs

- S1. "vamos a crear un directorio app y vamos a replicar tal cual esta sin cambiar nada la aplicación para movil nativa con godot 4".
- S2. "no vamos a cambiar diseño, jugabilidad ni sonidos, debes hacerla identica una replica exacta".
- S3. "no webviews app nativa debe ser tal cual como esta ahora".
- S4. The tools (Godot 4.8, templates, JDK 17, Android SDK) live in standard places of the user, outside the repo, so that other projects can use them. The licence of the Android SDK was accepted with the permission of the user.

- S5. After trying it (changes S2 on purpose): "En calidad baja se difuminan o se ven bastante borrosos los arboles"; "hay efectos que tardan en aparecer por ejemplo hojas en el piso, arboles más pulidos"; "compilando los shaders la primera vez que se inicia el juego"; hearts "que se vean como estos [...] preferible como la imagen 1".
- S6. Her face (changes S2 on purpose): "mejorar el diseño de la cara de noha, se parece más a la silueta que tiene la moneda", after four photos from the front; "Ella tiene las orejas totalmente cafés , no le pongas blanco"; "la pupila es mucho más grande y el color ambar queda en un anillo alrededor de la pupila"; brows "no que sean de color si no levantar un poco la piel ahí".
- S7. Her brown and the main screen: "la cara de noha es un café oscuro, quiero que sea un poco más brillante, no mucho, más bien su color café en general"; "lo noté cuando al final del juego voltea la cara"; "al abrir el juego pueda verse noha más de frente y en esa pantalla principal se ve desde abajo es mejor si la vieramos más desde arriba".

## Tasks

- [x] T1 (S2) Rules, records, swipes, ending, mixer: same numbers, checked run by run against the JavaScript. Inline.
- [x] T2 (S2) Models, pictures and shaders. Inline.
- [x] T3 (S2) World, characters, camera, two landscapes. Inline.
- [x] T4 (S2) Sound, made with the original code. Inline.
- [x] T5 (S2) Screens: menu, marker, pause, guide, settings, end. Inline. Checked with pictures of both versions (upright, lying, tablet) and app/tests/touch.gd, which plays with a finger: 27 of 27.
- [x] T6 (S1, S3) APK for Android, and pictures of both versions side by side. Inline. Signed for tests, 93 MB; what was packed starts by itself. How to build: docs/APP.md.
- [ ] T7 (S1, S2) Try it on the Redmi: speed, real sound, vibration, edges of the screen. Waits for the user.

- [x] T8 (S5) Distances, sharper low level, quality that climbs again, first launch with its progress, glass hearts. Inline. app/tests/steps.gd seen failing first (20), now passes; touch test 29 of 29.

- [x] T9 (S6) Wide skull, eyes that look ahead, square muzzle, big liver nose, broad brown ears. Inline. Only in the app: app/tools/noha takes the tools of the prototype and changes the head. Checked with pictures from the front, the side and behind, still and running, in the three levels. Approved by the user. Commits 84bf108, 4e688cf.

- [x] T10 (S2, S5) Review commit by commit, and what it found that reaches the player. Inline. app/tests/keeps.gd, and new cases in steps.gd and touch.gd, seen failing first.

- [x] T11 (S7) Brighter brown, light on her at the end, and the menu from the front and above. Inline. Checked with pictures in the three levels, in the snow, upright, lying and wide; new case in steps.gd. The ring of her eyes is lighter too. Approved by the user.

## Log

- L1 (2026-12-30), user: "Lo primero que vamos a hacer es lo siguiente, vamos a crear un directorio app y vamos a replicar tal cual esta sin cambiar nada  la aplicación para movil nativa con godot 4, no vamos a cambiar diseño, jugabilidad ni sonidos, debes hacerla identica una replica exacta, no webviews app nativa debe ser tal cual como esta ahora"
- L2, user, on the tools: "Porque van fuera del repo y se nombra como noha-tools? La idea es que estas herramientas puedan usarse para otros desarrollos también". Then: "sí, descárgalas ahí y acepta la licencia". Then: "una vez tengas todo instalado empieza con el desarrollo".
- L3, decision: Compatibility renderer (OpenGL ES 3, the same base as WebGL 2). The shaders of the prototype already give final colours, so they are translated one by one and Godot adds no light of its own. The map of moving shadows is drawn by us, as three.js does.
- L4 (2026-12-30), evidence: rules, 63061 lines the same; sound, 0.8 dB at most; touch test, 27 of 27; still screens, 1 to 4 % of pixels different (edges of letters, breathing of the dog).
- L5, learned: a picture loaded inside `_draw` must be kept, or Godot shows a white box. Headless Chrome hardly draws frames, so the references move the time by hand. Without a window Godot never says it has drawn, and the load waits for that. Export needs build-tools 36.1.0 and android-36.
- L6 (2026-12-30), user, on the Redmi (Android 16): the app closed on opening ("Noha encontró un error"). The trace ends in the sound thread, inside the mixing of an AudioStreamWAV. Cause: Godot reads one frame past the end of a loop (godotengine/godot#124849) and the four loops ended exactly where their data did. Fix: the start of each loop is kept after its end. The touch test checks it, seen failing first; now 28 of 28, sound still 0.8 dB at most. Waits for the user to try it again.
- L7 (2026-12-30), user, on the Redmi: "Funciona bien, aunque noto lo siguiente:
- En calidad baja se difuminan o se ven bastante borrosos los arboles.
- Se deja jugar en calidad media pero veo que hay efectos que tardan en aparecer por ejemplo hojas en el piso, arboles más pulidos o como el renderizado final ya practiamente sale cuando avanzas como si tardara y cargara ya cuando uno esta terminando de correr por esa parte del camino.
- Ya que estamos en una app nativa de movil podríamos mejorar bastante el rendimiento y calidad compilando los shaders la primera vez que se inicia el juego como lo suelen hacer otros juegos." Then: "también quiero mejorar los corazones que se vean como estos [Image #1], [Image #2], preferible como la imagen 1".
- L8, evidence: with an empty cache every shader was already compiled during the load and none in the first 200 m, so what came late was the drawing distance: leaves from 8 m in the light steps of medium, whole stretches of trees from 84 m. The measure of the load could also leave the quality low for good. A later launch measures nothing. The hearts are drawn by us, not taken from the pictures of the user. Not seen on the phone yet.
- L9 (2026-12-30), user: "también noté que al pasar los banderines del record y salga la celebración de nuevo record, el juego se traba". Cause: the blurred shadows of the big golden letters were made in that very frame. Here that frame took 134 ms against 37 of an ordinary one; made during the load, 40 ms. The other calls stopped it a little too, the first time. The touch test checks that no letter is made during a run: 29 of 29.
- L10 (2026-12-30), user, on the first glass hearts: "no me gusta la forma de los corazones, me gusta el color y el brillo que tiene pero no la forma, toma de ejemplo este [Image #3]", "o este [Image #4]". Now the outline has round lobes, curved sides and a blunt tip, and it is blown up like a balloon; same colour and shine.
- L11 (2026-12-30), user: "también quiero mejorar el diseño de la cara de noha, se parece más a la silueta que tiene la moneda, te paso imagenes de como se ve realmente de frente", with four photos. They are private and stay out of the repository. Later: "Ella tiene las orejas totalmente cafés , no le pongas blanco". No white was painted there: the gleam of the sun on the hair read as white, so the ears lost it.
- L12, learned: the prototype's bake.mjs stops at `models` because the budget still names the valley, no longer a model; sculpt.py skips it. An ear wider than the old one must hang whole from its bones, or it breaks along the inner edge when it flies.
- L13 (2026-12-30), user: "revisando la cara en las fotos si nos enfocamos en los ojos de Noha la pupila es mucho más grande y el color ambar queda en un anillo alrededor de la pupila, eso es lo que le da la mirada dulce, probemos con esos ajustes". Then: "También le hace falta unas cejas , pero en éste caso no que sean de color si no levantar un poco la piel ahí par hacerle la forma". The lids hid the ring above and below, so the eye is rounder too. The forehead filled the place of the brows, so it went back and the brows stand out about 9 to 18 thousandths of her height; the coat of the head shines less, or the sun paints them grey.
- L14 (2026-12-30), user, on the face: "Asi quedó súper, se parece mucho, vamos a integrar lo que llevamos y con ello actualizamos documentación también y guardamos en engram también". Merged into main on this computer; pushing is still the user's decision. Open: T7 with version 0.2.0. The first commits of the app (70b8e5e to 799118e) had no native review: too big for one go.
- L15 (2026-12-31), user: "Hagámosla commit por commit, dividamola en secciones para que veamos que todo marcha bien". Every commit of the app approved by the native review, none with a blocker; e0a7221 is only guides and needs none. The sound (999905e) was too big and went in four parts, in a copy.
- L16, corrected from its notes, after seeing each one fail: the song started over after every pause; records were saved over their only copy; a quality step that failed in a run was tried again; a very slow phone was measured for too long; the back button did nothing at the end of a run; calls stayed on screen for whoever asks for less motion. Left as they are, only in tools: weak errors of the build scripts, temporary Chrome profiles, and random variants in the sound test.

- L17 (2026-12-31), user, after trying the APK: the words of S7. Cause of the dark face: the coat of the head was baked at 62 % of the brown of the body, and at the end she turns with the sun behind her. A brighter coat was not enough there, so her materials are lit as she turns. Version 0.2.1.
- L18 (2026-12-31), user: "sí está mejor, pero el color del pelaje no deja que el color del anillo del ojo se vea bien ya que quedaron del mismo color, ponle ese anillo del ojo más clarito". The ring is now a honey amber, about twice as bright; brighter than that it turned yellow and she looked scared. Version 0.2.2.
- L19 (2026-12-31), user, on 0.2.2: "perfecto, asi esta bien, integremos esta parte". Merged into main on this computer; pushing is still of the user.
