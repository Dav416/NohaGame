# Obstacles that are seen at once (first part of stage 4)

Branch `feat/obstacles`. One pull or merge at the end, after the user approves. Tests: `npm test` in `prototipo/`, and the pages of `prototipo/tests/` in a browser.

## Specs

- S1. "los objetos sean notorios y de fácil reconocimiento, en el celular son más dificiles de ver"; "muchas veces los ocultan las sombras". Target (mine, told to the user): colour difference of 25 or more with the path around, at 8 and 18 m, at the 6 measured places, in Low and Medium.
- S2. "atractivo a la vista y que no dañe la animación del juego"; "que haga parte del mundo de manera coherente". Target: they cost no more than today, 1.8 ms a frame on the Redmi.
- S3. References, only as a guide (their licence is unknown): log with pale plates of bark, cut ends and twigs; rounded bench of sage green concrete; green wheelie bin with lid, handle and wheels; broad tree with roots and lively green leaves; branch with big bright leaves; faceted rock with pale and ochre veins.
- S4. Same size to crash into and same way to dodge each one: `src/rules.js` does not change.
- S5. "crear las imagenes con blender [...] lo podemos instalar", "podemos buscar más referencias gratuitas en internet": only sources with a clear free licence (CC0), noted in the README.

## Tasks

- [x] T1 (S1-S5) Blender 4.5.9, the tool that builds them, log and bench; before and after pictures for approval. Inline.
- [x] T2 (S1-S5) Bin, rock, tree, branch and pile. After the approval of T1. Inline.
- [x] T3 (S1, S2) Measure on the Redmi, documents, merge. Inline.

## Log

- L1 (2026-12-30), user: "Ahora antes de la etapa 4 necesitamos arreglar la visibilidad de los obstaculos, en el celular apenas y se notan las sillas y los troncos, muchas veces los ocultan las sombras y podemos darle una imagen más viva en 3d , referencia para tronco [Image #1], referencia para silla [Image #2], referencia bote de basura [Image #3], referencia arbol [Image #4], ramas arbol [Image #5], referencia piedras [Image #6] estas solo son imagenes de referencia, podemos contruir imagenes basados en ellas, ya que sabemos que dibujarlas daña el rendimiento, podemos buscar más referencias gratuitas en internet, crear las imagenes con blender, en este pc no está instalado, lo podemosm instalar, la idea es que los objetos sean notorios y de fácil reconocimiento, en el celular son más dificiles de ver , revisa planea y dame los detalles"
- L2, user: "no se si iria de la mano con el plan 4, revisa". Yes: same tools and method, so it is done first, as its first part.
- L3, user: "queremos que sea atractivo a la vista y que no dañe la animación del juego queremos que haga parte del mundo de manera coherente"
- L4, measured on the computer at 393x740, colour difference in Medium: branch 8-21, log and pile 6-25, bench 15-31, rock 17-29, tree 17-25, bin 25-42. Low: branch 4-11, log 7-25. Causes: the sun is ahead, so the side seen is always the dark one; log, branch and tree share the dark bark of the park.
- L5, user, to installing Blender and starting with the log and the bench: "sí, hazlo"
- L6, T1 built, waiting for the user to approve the look. Measuring only the object (before, its cast shadow counted too): log 7-25 -> 21-44 (10 of 12 places at 23-25 or more, the lowest at 18 m in full sun), bench 23-31 -> 35-52, in Low and Medium. Triangles: log 1640 -> 652, bench 1488 -> 300. The pile already wears the new log: 31-52. `npm test` 109/109. Not yet done: browser pages, cost on the Redmi. Nothing committed.
- L7, user: "No me gusta como se ve la silla y el tronco está muy brilloso, haz el tronco más opaco y la silla que quede más similar a una silla de parque que tenga un efecto más de piedra y de musgo como la de antes pero que sea más notoria"
- L8, second version, waiting for approval. This replaces the sage green bench of S3. Bench: thick seat on two carved legs, pale worn stone with moss, 340 triangles, difference 25-42. Log: matte beige bark with a little moss, 652 triangles, difference 16-34 (under 25 in 4 of 12 places, all in full sun). Pile 20-36. `npm test` 109/109.
- L9, user, about the second version: "Me gustan". T1 approved; T2 starts.
- L10, T2 built, waiting for the user's opinion. Difference with what is behind, point by point (needed for the branch: averages hide leaves against leaves), lowest and highest of 12 places in Medium: rock 27-31 -> 30-44, bin 40-51 -> 45-54, tree 30-33 -> 38-41, branch 25-32 -> 31-44, bench 30-44, log 27-40, pile 28-41. Triangles: rock 1400 -> 42, bin 1032 -> 420, tree 1712 -> 1466, branch 3432 -> 1404. Old models and the unused stone texture removed: the download stays the same (447 KB out, 461 KB in). Rebuilding the park with bake.mjs will place the grass differently, because the old leaves used the same dice.
- L11, checks: `npm test` 109/109; live, offline and quality pages passed. The quality page now asks that obstacles wear their own light at every level, instead of reflecting the sky in High. Pending: Redmi, and the other pages before the merge.
- L12, user: "Mejor solo el tronco y la silla nuevos , y para lo otro conservemos lo anterior con un poco de brillo para que se logren ver". Then: "Cuando dije el tronco me refería la que está en el piso, con respecto a los nuevos árboles están demasiado brillantes" and "Queremos que sean vistosos para esquivarlos pero si dañar la esencia del juego".
- L13, T2 as it stays: rock, bin, tree and branch are the previous models with `lift`, a little light from the side of the player (src/materials.js). This replaces their part of S3; the ones made in Blender are in commit 1d6d78a. The pile wears the new log. Difference point by point in Medium: rock 27-31 -> 29-42, bin 40-51 -> 52-56, tree 30-33 -> 30-33, branch 25-32 -> 26-31: the last two were left soft on purpose.
- L14, checks: `npm test` 109/109; live, quality, offline, settings and modes pages passed. One of the runs of the quality page passed but logged five shader errors (code 1282, no message); three more runs had none. Cause unknown; look for it on the Redmi.
- L15, user: "Según las imágenes veo que se nota menos la rama  que al principio, que opciones tenemos para mejorarla". Right: lighter wood matched the tone of the path (two places went from 12 to 4 and 5). Then, about the one made in Blender: "Es tentativa la opción 2 pero los árboles con la rama reslatarian sobre los otros así que tocaría cambiar todos los árboles".
- L16, trial, not committed: its tree is the previous one, only the arm and its leaves are made in Blender, with dark wood and greens like the park, and a soft shade on the ground. Point by point in Medium 29-35 (before 25-32, last version 26-31).
- L17, user: "La rama nueva esta bien, pero no concuerda con el arbol, prefiero cambiar todos los arboles y dejar la nueva rama dame un ejemplo de como quedaría". The arm is approved; next, an example with new bark and leaf pictures for every tree, same triangles.
- L18, example shown, not committed: new `leaf.webp` and `bark_*.webp` (bake.mjs textures leaf,bark) and greener leaves, for all trees. Same triangles. Tree on the path 32-36 point by point (before 30-33), branch 29-36. Not measured on the Redmi.
- L19, user: "si deja algunas copas con toques dorados y naranjas dale el ambiente otoñal y aplica los cambios". Trees approved and applied: about half stay green and the rest turn golden green, gold or orange, one tint for each tree (src/world.js), also in the far pictures. Those of the obstacles are always green, to stand out from the path.
- L20, checks: `npm test` 109/109; live, quality, offline, settings, modes and phones pages passed, with no shader errors. Pending: Redmi (T3).
- L21, user: "Cuando se acabe la partida volvamos a poner a noha que mire hacia atrás jadeando antes de que salga el aviso del final del récord y los metros recorridos". It was the end of a level won, removed in 06fa653. Back for every fall (src/ending.js). They stop where there is room, and the record is saved at the fall, not with the panel.
- L22, user: "También haz que noha arrastre la enano unos pocos metros antes de esa animación". 6 m at 6 m/s (3 to 14 to find room), leash tight and the gnome bouncing.
- L23, user: "También mejores el agacharse del enano para que se note un poco más". Height while ducking 0.90 m, before 1.17 (running 1.40): squatting, hat folded back, some dust. Rules and hit sizes unchanged.
- L24, user: "Me gusta, quedó muy bien, aquí están las imágenes de la prueba". Redmi, parts.html, Medium: 57 fps, 96 % of frames on time, longest 34 ms; one frame 15.3 ms (margin 0.5); obstacles 1.7 ms ± 0.2 (before 1.8), trees 1.4, path 2.2. Merged into local main; the push is of the user.
