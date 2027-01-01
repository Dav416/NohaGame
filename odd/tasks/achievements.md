# Achievements, Loki and his golden statuette (stage 9, second delivery)

In the app only. Branch: `feat/achievements`, from `feat/store`. Delivery: ask-on-risk; the user pushes and approves merges.
Runner: `godot --headless --path app -s res://tests/<name>.gd`; touch.gd needs a window.

## Specs

- S1. A system of achievements, "hacer ese sistema de logros para regalar varias razas y sus estatuilla coleccionables": data (metres, condition, prize), so that a breed is added without touching the rules.
- S2. The first: "llegar a 2200 metros sin perder vida en modo libre dificultad difícil" gives "a 'Loki' un perro salchicha"; "si en competitivo logran el logro se da una estatuilla dorada de esa raza para tenerlo en una colección", besides the breed. Changed on 2027-01-01: "con 1000m sin golpes se consigue a Loki y la estatuilla se consigue con 1250 sin golpes", "Y la estatuilla solo en competitivo", "ganar la estatuilla da croquetas de premio" (L10).
- S3. Loki looks like his photos: "es un salchicha blue, rojo fuego". Long body, short legs; almost black back, blue-grey head with a silver muzzle; fire on brows, sides of the muzzle, chest, legs and under the tail; long ears with wavy fringes, brown nose, dark eyes, long thin tail held high.
- S8. Changed on 2027-01-01 after playing 0.11.2 (L12): "el color del cuerpo es como el gris que se ve en la cabeza, el color rojo que le pusiste quedo bien"; "El cuello de Loki recortarlo un poco, quedó muy largo"; "Al final de la escena las orejas de loki se ven con pelos blancos", which must not happen.
- S9. Asked on 2027-01-01 (L14): "poner Noha Game al iniciar el juego y en el inicio y cuando finalice la carrera poner en grande el nombre del perro"; a counter of kibble beside the hearts was made in 0.11.4 and taken out in 0.11.5: "quitemos el contador, no me gusta" (L16).
- S4. Breeds and statuettes live in the collection. What is missing is an outline with its achievement. They are never sold. From there he chooses who he walks.
- S5. "no cambiamos dificultad": with Loki the rules are the same.
- S6 (proposals in docs/PLAN.md, told to the user without objection). Without losing life is without any hit until the goal: a bone does not mend it, and slipping does not count. During the walk he sees whether it still stands, and it is celebrated when it is done.
- S7. Nothing already won or bought may be lost; harness, scarf and animals also work with Loki.

## Tasks

- [x] T1 (S3) Loki: shape, coat, bones, fringes, his harness and scarf. Inline.
- [x] T2 (S1, S2, S6, S7) Achievements and breeds without graphics. Inline.
- [x] T3 (S3, S5, S7) Loki in the game: choosing, framing, sounds, words. Inline.
- [x] T4 (S2) The golden statuette. Inline.
- [x] T5 (S4, S6) Collection, sign during the walk, celebration and panel. Inline.
- [ ] T6 Trial APK for the Redmi, now 0.11.7.
- [x] T7 (S8) Grey body, shorter neck, no white locks. Inline. Trial APK 0.11.3; the user approves it in T6.
- [x] T8 (S9) Titles. Inline. The user approves it in T6.

## Log

- L1 (2026-12-31), the user, about 0.10.0: "Funciona bien, me gustan sigue con la entrega  2". The earlier requests are in store.md and quoted above.
- L2 (2027-01-01): T1-T5 done. Loki is made by app/tools/loki, in Blender, with the coat at 2048; 41,496 triangles against Noha's 39,896 (far away 10,646 and 10,010). Observed: feats 29, goods 18, rewards 42, steps 47, lesson 24, keeps 13, dangers 39 in each of three modes, setout 22, warm 6, danger_sound 27, touch by parts menu 27, run 26, lesson 9, shop 23, feats 20. All pass.
- L3 (2027-01-01): found on the way and fixed: the pictures of the prizes were loaded when setting out (setout), and the rim light shone on what faces the ground, which shows in so low a dog (pbr.gdshaderinc; Noha's menu changes in 0.22 % of its values).
- L4 (2027-01-01): tests/fair.gd now says how many walks reach 2200 m unhurt: with dangers, the veteran 10 % in hard and 4 % in competitive, the skilled 10.7 % and 9.3 %, of 150 walks each.
- L5 (2027-01-01): T6, APK 0.11.0 (code 22) built. It stays open until the user has tried it on the Redmi: frames per second with Loki are not measured.
- L6 (2027-01-01): the native review (risk, reliability) of 1955a5d..3fa05d1 approved it with one warning, fixed afterwards: a record passed while the prize is being celebrated waits, and its confetti fell behind him. touch feats, now 21.
- L7 (2027-01-01), the user, after playing 0.11.0: "el logro está muy difícil debido a la dificultad la menos en competitivo máximo llegué a los 1400m sin golpe", "si vamos a tener varios logros no nos daria para mostrarlos a todos debajo de la barra de recorrido", and, to the options offered: "1200m sin golpes".
- L8 (2027-01-01): goal at 1200 m, version 0.11.1 (code 23). tests/fair.gd, with dangers, 150 walks: the veteran 28.7 % in hard and 15.3 % in competitive; the regular player 0 % in both, of 100. feats 29 (8 seen failing first), goods 18, rewards 42, steps 47, touch feats 21.
- L9: for several achievements it was proposed, and not answered: one sign only, which passes to the next one that can still be won, and a screen with all of them and the best attempt at each. To decide when the second achievement is made.
- L10 (2027-01-01), the user, before trying 0.11.1: "Hagamos esto, con 1000m sin golpes se consigue a Loki y la estatuilla se consigue con 1250 sin golpes", "Y la estatuilla solo en competitivo", "A bueno y ganar la estatuilla da croquetas de premio". He gave no amount: 1000 is an assumption (the trophy of 1000 m in competitive gives 400).
- L11 (2027-01-01): two achievements, version 0.11.2 (code 24). The sign passes to the next one when one is won, so that part of L9 is done; the screen with all of them is still to decide. tests/fair.gd, with dangers, the veteran: Loki 35 % in hard (120 walks) and 20 % in competitive (150), the statuette 13.3 %. feats 40, goods 18, rewards 42, steps 47, setout 22, touch feats 26 and run 26.
- L12 (2027-01-01), the user, after playing 0.11.2, with a picture of the end and two photos: "Loki quedó muy bien pero el pelaje es más gris, quedo de color negro, el color del cuerpo es como el gris que se ve en la cabeza, el color rojo que le pusiste quedo bien.", "El cuello de Loki recortarlo un poco, quedó muy largo", "Al final de la escena las orejas de loki se ven con pelos blancos". The store (feat/store) was merged into main and pushed the same day.
- L13 (2027-01-01): T7 done, version 0.11.3 (code 25). The body has the grey of the head; the neck is 31 % shorter (0.42 to 0.29 m); his scarf hangs less, so that the strap does not show through it. The white locks: all their faces were wound against their normals, so they were lit from behind; feats.gd checks it now (3000 of 3000 wrong before, 0 after). Seen in pictures at the end in autumn and in the mountain, in the run and in the store. feats 42, goods 18, rewards 42, steps 47, lesson 24, keeps 13, dangers 39, setout 22, warm 6, touch 27 + 26 + 9 + 23 + 26. Frames per second on the Redmi are not measured.
- L14 (2027-01-01), the user, while trying 0.11.3: "Anotemos tu sugerencia de la barra de recorrido y la moneda del record." (written in docs/PLAN.md, stage 11), "El texto que aparece en grande dice Noha, puede confundir cuando usamos otro perro, podemos poner Noha Game al iniciar el juego y en el inicio y cuando finalice la carrera poner en grande el nombre del perro.", "Poner contador de croquetas al lado derecho de las vidas para saber cuantas se van acumulando", and a table of what kibble is earned, with how long each kind of thing takes, to see whether to improve it.
- L15 (2027-01-01): T8 done, version 0.11.4 (code 26). With a record, the name is in gold and the text starts with "¡Nuevo récord!". Run.worth() counts without giving; the panel says the same number. On screens under 385 wide the metres are a little smaller, so that five figures fit. feats 42, goods 18, rewards 47, steps 47, lesson 24, keeps 13, dangers 39, setout 22, warm 6, touch 27 + 29 + 9 + 23 + 26. Economy, simulated: the goals of competitive give 13,750 once, more than the whole store (11,600). Nothing was changed: the user decides.
- L16 (2027-01-01), the user: "quitemos el contador, no me gusta". Taken out whole, with Run.worth() and its tests; the hearts and the metres are again as in 0.11.3. Version 0.11.5 (code 27).
- L17 (2027-01-01), the user, with a picture of a record of 138 m with Loki in 0.11.5: "Me gusta como queda", and "Vi que se deformo la foto a la que normalmente se ve al final del juego". With a record the coin and the medals push the panel up, and Main._portrait() lowered the camera to fit the dog above it: 0.2 to 1.9 m under the ground, with both dogs. Now it looks further down instead, and never leaves the path, where a lamp came in between; the coin may cover half its height of the dog. touch run checks it with both dogs, the three lanes and six heights of the panel (seen failing first). The tip of his scarf no longer goes under the strap. Version 0.11.6 (code 28).
- L18 (2027-01-01), the user, with a picture of the end in 0.11.6: "la final sobra la linea de meta, el botón de pausa también, los metros la lado de ese botón también, pues ya se muestra en el resumen, incluso los corazones vacíos también están de más". Screens.panel() hides the whole layer of the walk at the end, with the bone and the sign of the achievement; the pause keeps it. touch run checks it (seen failing first). Version 0.11.7 (code 29).
